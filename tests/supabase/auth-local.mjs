import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';

// This suite has fixed loopback destinations, including Auth and Mailpit.
const endpoint = 'http://127.0.0.1:54321';
const mailbox = 'http://127.0.0.1:54324';
const publicKey = process.env.COLLEGE_CUP_LOCAL_PUBLIC_KEY;
const adminEmail = process.env.COLLEGE_CUP_LOCAL_ADMIN_EMAIL;
const adminPassword = process.env.COLLEGE_CUP_LOCAL_ADMIN_PASSWORD;

function isPublicKey(key) {
  if (!key) return false;
  if (key.startsWith('sb_publishable_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon';
  } catch {
    return false;
  }
}

function client(storage) {
  return createClient(endpoint, publicKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: Boolean(storage),
      detectSessionInUrl: false,
      ...(storage && { storage }),
    },
  });
}

function ok(result, action) {
  assert.equal(result.error?.code ?? result.error?.name ?? null, null, action);
  return result.data;
}

async function confirmEmail(sdk, email) {
  const query = new URLSearchParams({ query: 'to:' + email });
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const result = await fetch(mailbox + '/api/v1/search?' + query, { redirect: 'error' });
    assert.equal(result.ok, true, 'local Mailpit search');
    const body = await result.json();
    const messageId = body.messages?.[0]?.ID;
    if (messageId) {
      const response = await fetch(mailbox + '/api/v1/message/' + encodeURIComponent(messageId), {
        redirect: 'error',
      });
      assert.equal(response.ok, true, 'local confirmation message');
      const message = await response.json();
      const text =
        String(message.Text ?? '') + ' ' + String(message.HTML ?? '').replaceAll('&amp;', '&');
      const url = text.match(/https?:\/\/[^\s<>"']+\/auth\/v1\/verify\?[^\s<>"']+/)?.[0];
      const link = url && new URL(url);
      assert(
        link && /^(localhost|127\.0\.0\.1)$/.test(link.hostname),
        'expected a loopback verification link',
      );
      const token = link.searchParams.get('token');
      assert(token, 'expected a signup token');
      ok(await sdk.auth.verifyOtp({ type: 'signup', token_hash: token }), 'confirm signup');
      return;
    }
    await setTimeout(500);
  }
  assert.fail('No confirmation delivered to local Mailpit');
}

function version(profile, extras = {}) {
  return {
    p_id: profile.id,
    p_expected_version: profile.version,
    p_request_id: crypto.randomUUID(),
    ...extras,
  };
}

async function profile(sdk, id) {
  return ok(await sdk.from('profiles').select('*').eq('id', id).single(), 'read own profile');
}

test(
  'local Auth, profile provisioning and direct API authorization',
  { timeout: 90000 },
  async () => {
    assert(
      isPublicKey(publicKey),
      'Set COLLEGE_CUP_LOCAL_PUBLIC_KEY to the local publishable/anon key',
    );
    assert(
      adminEmail && adminPassword,
      'Set the bootstrapped local test administrator credentials',
    );
    const guest = client();
    const colleges = ok(
      await guest.from('colleges').select('id,slug').order('slug'),
      'anonymous college directory',
    );
    assert.equal(colleges.length, 8);
    const [first, second] = colleges;
    assert.equal(
      ok(
        await guest.from('seasons').select('id').eq('is_active', true).eq('is_demo', true),
        'active demo season',
      ).length,
      1,
    );
    ok(await guest.from('events').select('id'), 'anonymous legacy published event read');
    assert((await guest.from('profiles').select('id')).error, 'anonymous profile read denied');
    assert((await guest.rpc('list_pending_affiliations')).error, 'anonymous admin call denied');
    assert((await guest.rpc('list_users')).error, 'anonymous user directory denied');

    const store = new Map();
    const storage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    };
    const student = client(storage);
    const administrator = client();
    const events = [];
    const listener = student.auth.onAuthStateChange((event) => {
      events.push(event);
    });
    const email = 'phase-one-' + crypto.randomUUID() + '@example.test';
    const password = crypto.randomUUID() + 'aA1!';
    const signup = {
      email,
      password,
      options: {
        data: {
          role: 'administrator',
          college_id: first.id,
          affiliation_verified_at: '2026-01-01',
        },
      },
    };
    const registered = ok(await student.auth.signUp(signup), 'register');
    const userId = registered.user?.id;
    assert(userId && !registered.session, 'unconfirmed signup has an Auth ID and no session');
    await confirmEmail(student, email);
    const duplicate = await guest.auth.signUp(signup);
    assert(!duplicate.data.session, 'duplicate signup cannot create an authenticated session');
    if (duplicate.error)
      assert(
        ['user_already_exists', 'email_exists'].includes(duplicate.error.code),
        'expected duplicate signup response',
      );
    const invalid = await student.auth.signInWithPassword({
      email,
      password: password + 'invalid',
    });
    assert.equal(invalid.error?.code, 'invalid_credentials');
    ok(await student.auth.signInWithPassword({ email, password }), 'sign in after confirmation');
    assert(events.includes('SIGNED_IN'));
    const restored = client(storage);
    assert.equal(ok(await restored.auth.getSession(), 'restore session').session?.user.id, userId);

    const before = await profile(student, userId);
    assert.equal(before.id, userId);
    assert.equal(before.role, 'student');
    assert.equal(before.college_id, null);
    assert.equal(before.affiliation_verified_at, null);
    assert.equal(before.requested_college_id, null);
    assert(
      (await student.from('profiles').update({ role: 'administrator' }).eq('id', userId)).error,
    );
    assert(
      (
        await student
          .from('profiles')
          .update({ college_id: first.id, affiliation_verified_at: new Date().toISOString() })
          .eq('id', userId)
      ).error,
    );
    assert(
      (await student.from('profiles').insert({ id: userId, display_name: 'Duplicate' })).error,
    );
    assert((await student.from('admin_audit_log').select('id')).error);
    assert((await student.rpc('list_pending_affiliations')).error);
    assert.equal((await student.rpc('list_users')).error?.code, 'PT403');
    assert(
      (
        await student.rpc(
          'update_user_role',
          version(before, { p_role: 'administrator', p_reason: 'Test' }),
        )
      ).error,
    );

    const update = version(before, { p_display_name: 'Local test student' });
    const edited = ok(await student.rpc('update_profile', update).single(), 'change display name');
    assert.equal(edited.version, before.version + 1);
    assert.deepEqual(
      ok(await student.rpc('update_profile', update).single(), 'safe retry'),
      edited,
    );
    assert.equal(
      (await student.rpc('update_profile', { ...update, p_display_name: 'Modified retry' })).error
        ?.code,
      'PT409',
    );
    const pending = ok(
      await student
        .rpc('request_affiliation', version(edited, { p_college_id: first.id }))
        .single(),
      'request college',
    );
    assert.equal(pending.college_id, null);
    assert.equal(pending.requested_college_id, first.id);
    const decision = version(pending, {
      p_college_id: first.id,
      p_decision: 'approve',
      p_reason: 'Disposable local evidence',
    });
    assert.equal((await student.rpc('verify_college_affiliation', decision)).error?.code, 'PT403');

    const admin = ok(
      await administrator.auth.signInWithPassword({ email: adminEmail, password: adminPassword }),
      'sign in as provisioned local admin',
    );
    assert.equal((await profile(administrator, admin.user.id)).role, 'administrator');
    assert.deepEqual(
      ok(
        await student.from('profiles').select('id').eq('id', admin.user.id),
        'other profiles are filtered',
      ),
      [],
    );
    const queue = ok(
      await administrator.rpc('list_pending_affiliations', { p_limit: 100 }),
      'read affiliation queue',
    );
    assert(queue.some((member) => member.id === userId));
    const directory = ok(
      await administrator.rpc('list_users', {
        p_limit: 100,
        p_role: 'student',
        p_pending_affiliation: true,
      }),
      'read filtered account directory',
    );
    assert(directory.some((member) => member.id === userId));
    const approved = ok(
      await administrator.rpc('verify_college_affiliation', decision).single(),
      'approve affiliation',
    );
    assert.equal(approved.college_id, first.id);
    assert(approved.affiliation_verified_at);
    const change = ok(
      await student
        .rpc('request_affiliation', version(approved, { p_college_id: second.id }))
        .single(),
      'request different college',
    );
    assert.equal(change.college_id, first.id);
    const rejected = ok(
      await administrator
        .rpc(
          'verify_college_affiliation',
          version(change, {
            p_college_id: second.id,
            p_decision: 'reject',
            p_reason: 'Disposable local evidence',
          }),
        )
        .single(),
      'reject change',
    );
    assert.equal(rejected.college_id, first.id);
    assert.equal(rejected.requested_college_id, null);

    const role = (row, next) =>
      administrator
        .rpc('update_user_role', version(row, { p_role: next, p_reason: 'Local role test' }))
        .single();
    let latest = ok(await role(rejected, 'organizer'), 'assign organizer');
    assert.equal((await student.rpc('list_pending_affiliations')).error?.code, 'PT403');
    assert(
      (await student.from('events').insert({ status: 'approved' })).error,
      'organizer event writes are deferred',
    );
    latest = ok(await role(latest, 'administrator'), 'promote second local test account');
    try {
      ok(
        await student.rpc('list_pending_affiliations'),
        'promoted account can manage affiliations using its existing session',
      );
    } finally {
      ok(await role(latest, 'student'), 'demote local test account');
    }
    assert.equal(
      (await student.rpc('list_pending_affiliations')).error?.code,
      'PT403',
      'demotion applies to the same session',
    );
    ok(await student.auth.signOut({ scope: 'local' }), 'sign out');
    assert.equal(ok(await student.auth.getSession(), 'signed-out session').session, null);
    assert(events.includes('SIGNED_OUT'));
    listener.data.subscription.unsubscribe();
  },
);
