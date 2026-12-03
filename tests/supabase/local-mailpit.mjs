import assert from 'node:assert/strict';
import { setTimeout } from 'node:timers/promises';

const mailbox = 'http://127.0.0.1:54324';

export async function confirmEmail(sdk, email) {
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
      const { error } = await sdk.auth.verifyOtp({ type: 'signup', token_hash: token });
      assert.equal(error?.code ?? error?.name ?? null, null, 'confirm signup');
      return;
    }
    await setTimeout(500);
  }
  assert.fail('No confirmation delivered to local Mailpit');
}
