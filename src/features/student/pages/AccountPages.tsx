import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { sessionKey, useAccount } from '@/app/useAccount';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, ErrorState, Input, Select, Spinner } from '@/components/ui';
import { isMockMode, repositories } from '@/data/adapters';
import { RepositoryError, type SessionInfo } from '@/data/contracts';
import type { UserProfile } from '@/types/domain';

function accountDestination(profile: UserProfile) {
  if (profile.role === 'administrator') return '/admin';
  return profile.collegeId ? '/home' : '/onboarding';
}

export function AccountError({ error }: { error: unknown }) {
  const { t } = useTranslation('student');
  const code = error instanceof RepositoryError ? error.code : 'INTERNAL_ERROR';
  return <p role="alert">{t(`account.errors.${code}`)}</p>;
}

export function AccountAccessPage({ register = false }: { register?: boolean }) {
  const { t } = useTranslation('student');
  const { session, profile } = useAccount();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = values.get('email');
    const password = values.get('password');
    if (typeof email !== 'string' || typeof password !== 'string') return;
    const credentials = { email, password };
    setBusy(true);
    setError(null);
    try {
      if (register) {
        const result = await repositories.auth.signUp(credentials);
        if (result.state === 'confirmation_required') {
          form.reset();
          setConfirmation(true);
          return;
        }
      } else {
        await repositories.auth.signIn(credentials);
      }
      const user = await repositories.auth.getCurrentUser();
      if (!user) throw new RepositoryError('INTERNAL_ERROR');
      void navigate(accountDestination(user), { replace: true });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  if (!isMockMode && profile.data && !profile.isError) {
    return <Navigate to={accountDestination(profile.data)} replace />;
  }

  const loading = !isMockMode && (session.isPending || (session.data && profile.isPending));
  const accountFailure = session.error ?? profile.error;
  return (
    <PageContainer>
      <SectionHeading title={t(register ? 'routes.register' : 'routes.login')} />
      <Card className="grid max-w-xl gap-4">
        {loading ? (
          <Spinner label={t('account.loading')} />
        ) : confirmation ? (
          <p role="status">{t(isMockMode ? 'account.demoConfirmation' : 'account.confirmation')}</p>
        ) : (
          <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
            <label className="grid gap-2">
              {t('account.email')}
              <Input name="email" type="email" autoComplete="email" required />
            </label>
            <label className="grid gap-2">
              {t('account.password')}
              <Input
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 8 : undefined}
                required
              />
            </label>
            {(error || accountFailure) && <AccountError error={error ?? accountFailure} />}
            <Button type="submit" loading={busy}>
              {t(register ? 'routes.register' : 'routes.login')}
            </Button>
          </form>
        )}
        {isMockMode && !register && <p>{t('account.demoCredentials')}</p>}
        <Link className="text-link" to={register ? '/login' : '/register'}>
          {t(register ? 'routes.login' : 'routes.register')}
        </Link>
      </Card>
    </PageContainer>
  );
}

export function AccountSignOut() {
  const { t } = useTranslation('student');
  const signOut = useMutation({
    mutationFn: repositories.auth.signOut,
  });
  return (
    <>
      {signOut.isError && <AccountError error={signOut.error} />}
      <Button variant="secondary" loading={signOut.isPending} onClick={() => signOut.mutate()}>
        {t('account.signOut')}
      </Button>
    </>
  );
}

export function AccountHomePage() {
  const { t } = useTranslation('student');
  return (
    <PageContainer>
      <SectionHeading title={t('account.homeTitle')} description={t('account.homeDescription')} />
      <Card className="grid max-w-xl gap-4">
        <Link className="text-link" to="/profile">
          {t('routes.profile')}
        </Link>
        <AccountSignOut />
      </Card>
    </PageContainer>
  );
}

export function ProfilePage({ onboarding = false }: { onboarding?: boolean }) {
  const { t, i18n } = useTranslation('student');
  const { profile } = useAccount();
  const user = profile.data;
  const queryClient = useQueryClient();
  const [requestedCollege, setRequestedCollege] = useState('');
  const colleges = useQuery({
    queryKey: ['colleges', 'directory'],
    queryFn: repositories.profile.listColleges,
  });
  const accept = (updated: UserProfile) => {
    if (queryClient.getQueryData<SessionInfo | null>(sessionKey)?.userId !== updated.id) return;
    const key = ['profile', updated.id];
    queryClient.setQueryData<UserProfile>(key, (cached) =>
      cached && cached.version > updated.version ? cached : updated,
    );
    void queryClient.invalidateQueries({ queryKey: key });
  };
  const update = useMutation({ mutationFn: repositories.profile.updateProfile, onSuccess: accept });
  const request = useMutation({
    mutationFn: repositories.profile.requestAffiliation,
    onSuccess: accept,
  });
  if (!user) return null;

  const nameOf = (collegeId: string | null) => {
    const college = colleges.data?.find(({ id }) => id === collegeId);
    return college && (i18n.resolvedLanguage?.startsWith('zh') ? college.nameZh : college.nameEn);
  };
  const baseInput = () => ({
    id: user.id,
    expectedVersion: user.version,
    requestId: crypto.randomUUID(),
  });
  const selectable =
    colleges.data?.filter(({ id }) => id !== user.collegeId && id !== user.requestedCollegeId) ??
    [];
  const busy = update.isPending || request.isPending;
  return (
    <PageContainer>
      <SectionHeading title={t(onboarding ? 'routes.onboarding' : 'routes.profile')} />
      <div className="grid max-w-xl gap-4">
        {!onboarding && (
          <Card>
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                const displayName = new FormData(event.currentTarget).get('displayName');
                if (typeof displayName !== 'string') return;
                update.mutate({ ...baseInput(), displayName });
              }}
            >
              <label className="grid gap-2">
                {t('account.displayName')}
                <Input
                  key={user.displayName}
                  name="displayName"
                  defaultValue={user.displayName}
                  maxLength={80}
                  required
                />
              </label>
              {update.isError && <AccountError error={update.error} />}
              {update.isSuccess && <p role="status">{t('account.saved')}</p>}
              <Button type="submit" disabled={busy} loading={update.isPending}>
                {t('account.save')}
              </Button>
            </form>
          </Card>
        )}
        <Card className="grid gap-4">
          <h2>{t('account.affiliation')}</h2>
          {user.collegeId ? (
            <p>{t('account.verified', { college: nameOf(user.collegeId) ?? '' })}</p>
          ) : (
            <p>{t('account.unaffiliated')}</p>
          )}
          {user.requestedCollegeId && (
            <p role="status">
              {t('account.pending', { college: nameOf(user.requestedCollegeId) ?? '' })}
            </p>
          )}
          {colleges.isPending && <Spinner label={t('account.loading')} />}
          {colleges.isError && (
            <ErrorState
              title={t('account.errors.INTERNAL_ERROR')}
              description=""
              action={<Button onClick={() => void colleges.refetch()}>{t('account.retry')}</Button>}
            />
          )}
          {colleges.data && (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                request.mutate({ ...baseInput(), collegeId: requestedCollege });
              }}
            >
              <Select
                label={t('account.chooseCollege')}
                placeholder={t('account.chooseCollege')}
                value={requestedCollege}
                onValueChange={setRequestedCollege}
                options={selectable.map(({ id }) => ({ value: id, label: nameOf(id) ?? id }))}
                disabled={busy}
              />
              {request.isError && <AccountError error={request.error} />}
              <Button
                type="submit"
                loading={request.isPending}
                disabled={busy || !selectable.some(({ id }) => id === requestedCollege)}
              >
                {t('account.requestAffiliation')}
              </Button>
            </form>
          )}
        </Card>
        <Link className="text-link" to={user.role === 'administrator' ? '/admin' : '/home'}>
          {t('account.continue')}
        </Link>
        <AccountSignOut />
      </div>
    </PageContainer>
  );
}
