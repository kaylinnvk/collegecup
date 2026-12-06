import { createClient, type Session } from '@supabase/supabase-js';
import { z } from 'zod';
import { env } from '@/config/env';
import {
  RepositoryError,
  type AccountAdminRepository,
  type AuthRepository,
  type ProfileRepository,
  type SessionInfo,
  type VersionedProfile,
} from '@/data/contracts';
import { collegeSlugs, type UserProfile } from '@/types/domain';
import type { SportsRpcFunctions } from './supabaseSports';
import type { MatchResultRpcFunctions } from './supabaseMatchResults';

type ChampionshipRpcFunctions = {
  read_championship_standings: {
    Args: { p_filters: { seasonId: string; kind: 'season' } };
    Returns: unknown;
  };
};

let client: ReturnType<typeof createClient<Database>> | undefined;

export function getSupabaseClient() {
  if (env.VITE_DATA_MODE !== 'supabase' || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY)
    throw new Error(
      'Supabase is not configured. Set explicit credentials and VITE_DATA_MODE=supabase.',
    );
  client ??= createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

const profileRow = z.object({
  id: z.uuid(),
  display_name: z.string(),
  role: z.enum(['student', 'organizer', 'administrator']),
  college_id: z.uuid().nullable(),
  affiliation_verified_at: z.string().nullable(),
  requested_college_id: z.uuid().nullable(),
  affiliation_requested_at: z.string().nullable(),
  updated_at: z.string(),
  version: z.number().int().positive(),
});
const collegeRows = z.array(
  z.object({
    id: z.uuid(),
    slug: z.enum(collegeSlugs),
    name_en: z.string(),
    name_zh: z.string(),
    is_demo: z.boolean(),
  }),
);
type ProfileRow = z.infer<typeof profileRow>;
type ReadTable<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] };
type VersionArgs = ReturnType<typeof versionArgs>;
type ProfileRpc<Fields> = { Args: VersionArgs & Fields; Returns: ProfileRow };
// The adapters declare only their database schema slices. Compare them against the
// generated local database types after applying the migrations.
type Database = {
  public: {
    Tables: {
      profiles: ReadTable<ProfileRow>;
      colleges: ReadTable<z.infer<typeof collegeRows>[number]>;
      seasons: ReadTable<{
        id: string;
        name: string;
        starts_at: string;
        ends_at: string;
        is_active: boolean;
        is_demo: boolean;
      }>;
    };
    Views: Record<string, never>;
    Functions: SportsRpcFunctions &
      MatchResultRpcFunctions &
      ChampionshipRpcFunctions & {
        update_profile: ProfileRpc<{ p_display_name: string }>;
        request_affiliation: ProfileRpc<{ p_college_id: string }>;
        verify_college_affiliation: ProfileRpc<{
          p_college_id: string;
          p_decision: 'approve' | 'reject';
          p_reason: string;
        }>;
        update_user_role: ProfileRpc<{ p_role: UserProfile['role']; p_reason: string }>;
        list_pending_affiliations: {
          Args: { p_limit: number; p_after_at?: string; p_after_id?: string };
          Returns: ProfileRow[];
        };
        list_users: {
          Args: {
            p_limit: number;
            p_after_id?: string;
            p_role?: UserProfile['role'];
            p_pending_affiliation?: boolean;
          };
          Returns: ProfileRow[];
        };
      };
  };
};
function sessionInfo(session: Session): SessionInfo {
  return {
    userId: session.user.id,
    expiresAt: session.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
  };
}
function mapProfile(input: unknown): UserProfile {
  const parsed = profileRow.safeParse(input);
  if (!parsed.success) throw new RepositoryError('INTERNAL_ERROR');
  const row = parsed.data;
  return {
    id: row.id,
    displayName: row.display_name,
    role: row.role,
    collegeId: row.affiliation_verified_at ? row.college_id : null,
    affiliationVerifiedAt: row.college_id ? row.affiliation_verified_at : null,
    requestedCollegeId: row.requested_college_id,
    affiliationRequestedAt: row.affiliation_requested_at,
    updatedAt: row.updated_at,
    version: row.version,
  };
}
export function dataError(error: { code?: string }, status: number): RepositoryError {
  switch (error.code) {
    case 'PT401':
    case 'PGRST301':
    case 'PGRST303':
      return new RepositoryError('UNAUTHENTICATED');
    case 'PT403':
    case '42501':
      return new RepositoryError('FORBIDDEN');
    case 'PT422':
    case '22P02':
    case '22023':
    case '22007':
    case '22008':
    case '22003':
      return new RepositoryError('VALIDATION_ERROR');
    case 'PT404':
      return new RepositoryError('NOT_FOUND');
    case 'PT409':
    case '23505':
      return new RepositoryError('CONFLICT');
    default:
      return new RepositoryError(status === 0 ? 'NETWORK_ERROR' : 'INTERNAL_ERROR');
  }
}
function authError(error: { code?: string; status?: number; name: string }): RepositoryError {
  switch (error.code) {
    case 'invalid_credentials':
    case 'email_not_confirmed':
    case 'session_not_found':
      return new RepositoryError('UNAUTHENTICATED');
    case 'signup_disabled':
    case 'user_banned':
      return new RepositoryError('FORBIDDEN');
    case 'validation_failed':
    case 'weak_password':
    case 'email_address_invalid':
      return new RepositoryError('VALIDATION_ERROR');
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return new RepositoryError('CONFLICT');
    default:
      return new RepositoryError(
        error.name === 'AuthRetryableFetchError' ? 'NETWORK_ERROR' : 'INTERNAL_ERROR',
      );
  }
}
async function getSession() {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw authError(error);
  return data.session ? sessionInfo(data.session) : null;
}
async function getProfileFor(userId: string) {
  const { data, error, status } = await getSupabaseClient()
    .from('profiles')
    .select(
      'id,display_name,role,college_id,affiliation_verified_at,requested_college_id,affiliation_requested_at,updated_at,version',
    )
    .eq('id', userId)
    .maybeSingle();
  if (error) throw dataError(error, status);
  if (data === null) throw new RepositoryError('NOT_FOUND');
  return mapProfile(data);
}
export const supabaseAuth: AuthRepository = {
  getSession,
  async getCurrentUser() {
    const session = await getSession();
    if (!session) return null;
    try {
      return await getProfileFor(session.userId);
    } catch (error) {
      if (error instanceof RepositoryError && error.code === 'NOT_FOUND')
        throw new RepositoryError('INTERNAL_ERROR');
      throw error;
    }
  },
  async signUp({ email, password }) {
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: new URL('/login', window.location.origin).href },
    });
    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists')
        return { state: 'confirmation_required' };
      throw authError(error);
    }
    return data.session
      ? { state: 'signed_in', session: sessionInfo(data.session) }
      : { state: 'confirmation_required' };
  },
  async signIn({ email, password }) {
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw authError(error);
    return sessionInfo(data.session);
  },
  async signOut() {
    const { error } = await getSupabaseClient().auth.signOut({ scope: 'local' });
    if (error) throw authError(error);
  },
  subscribe(listener) {
    const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
      listener(session ? sessionInfo(session) : null);
    });
    return () => data.subscription.unsubscribe();
  },
};
function versionArgs({ id, expectedVersion, requestId }: VersionedProfile) {
  return { p_id: id, p_expected_version: expectedVersion, p_request_id: requestId };
}
async function mutateProfile(
  mutation: PromiseLike<{ data: unknown; error: { code?: string } | null; status: number }>,
) {
  const { data, error, status } = await mutation;
  if (error) throw dataError(error, status);
  return mapProfile(data);
}
export const supabaseProfile: ProfileRepository = {
  async getProfile() {
    const session = await getSession();
    if (!session) throw new RepositoryError('UNAUTHENTICATED');
    return getProfileFor(session.userId);
  },
  updateProfile(input) {
    return mutateProfile(
      getSupabaseClient()
        .rpc('update_profile', { ...versionArgs(input), p_display_name: input.displayName })
        .single(),
    );
  },
  requestAffiliation(input) {
    return mutateProfile(
      getSupabaseClient()
        .rpc('request_affiliation', { ...versionArgs(input), p_college_id: input.collegeId })
        .single(),
    );
  },
  async listColleges() {
    const { data, error, status } = await getSupabaseClient()
      .from('colleges')
      .select('id,slug,name_en,name_zh,is_demo')
      .order('slug');
    if (error) throw dataError(error, status);
    const parsed = collegeRows.safeParse(data);
    if (!parsed.success) throw new RepositoryError('INTERNAL_ERROR');
    return parsed.data.map((row) => ({
      id: row.id,
      slug: row.slug,
      nameEn: row.name_en,
      nameZh: row.name_zh,
      isDemo: row.is_demo,
    }));
  },
};
const adminPageSize = 25;
export const supabaseAccountAdmin: AccountAdminRepository = {
  async listUsers({ cursor, role, pendingAffiliation } = {}) {
    const { data, error, status } = await getSupabaseClient().rpc('list_users', {
      p_limit: adminPageSize + 1,
      ...(cursor && { p_after_id: cursor }),
      ...(role && { p_role: role }),
      ...(pendingAffiliation !== undefined && { p_pending_affiliation: pendingAffiliation }),
    });
    if (error) throw dataError(error, status);
    if (!Array.isArray(data)) throw new RepositoryError('INTERNAL_ERROR');
    const items = data.slice(0, adminPageSize).map(mapProfile);
    return { items, nextCursor: data.length > adminPageSize ? (items.at(-1)?.id ?? null) : null };
  },
  async listPendingAffiliations(cursor) {
    const { data, error, status } = await getSupabaseClient().rpc('list_pending_affiliations', {
      p_limit: adminPageSize + 1,
      ...(cursor && { p_after_at: cursor.requestedAt, p_after_id: cursor.profileId }),
    });
    if (error) throw dataError(error, status);
    if (!Array.isArray(data)) throw new RepositoryError('INTERNAL_ERROR');
    const items = data.slice(0, adminPageSize).map(mapProfile);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        data.length > adminPageSize && last?.affiliationRequestedAt
          ? { requestedAt: last.affiliationRequestedAt, profileId: last.id }
          : null,
    };
  },
  verifyAffiliation(input) {
    return mutateProfile(
      getSupabaseClient()
        .rpc('verify_college_affiliation', {
          ...versionArgs(input),
          p_college_id: input.collegeId,
          p_decision: input.decision,
          p_reason: input.reason,
        })
        .single(),
    );
  },
  updateUserRole(input) {
    return mutateProfile(
      getSupabaseClient()
        .rpc('update_user_role', {
          ...versionArgs(input),
          p_role: input.role,
          p_reason: input.reason,
        })
        .single(),
    );
  },
};
