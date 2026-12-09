import test from 'node:test';
import assert from 'node:assert/strict';
import { deliver } from '../functions/_lib/contact-auth.js';

test('unknown email creates a contact and requests a code; a repeat reuses the contact', async () => {
  const original = globalThis.fetch;
  const calls = [];
  let created = false;
  let saved = false;
  const DB = { batch: async () => [], prepare: () => ({ bind() { return this; }, async run() { saved = true; return { meta: { changes: 1 } }; } }) };
  globalThis.fetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith('/by-email')) return Response.json({ contacts: created ? [{ _id: 'contact123', email: ['owner@example.invalid'] }] : [] });
    if (url.endsWith('/api/contacts')) { created = true; return Response.json({ _id: 'contact123' }); }
    if (url.endsWith('/verify-email')) {
      const body = JSON.parse(options.body);
      assert.equal(body.email, 'owner@example.invalid');
      assert.equal(body.emailSubject, 'Your Peak Properties owner portal code');
      return Response.json({ requestId: 'request123' });
    }
    throw new Error('Unexpected URL');
  };
  try {
    const env = { APTLY_API_KEY: 'test', DB };
    await deliver(env, 'challenge', 'owner@example.invalid', null);
    assert.equal(created, true);
    assert.equal(saved, true);
    assert.ok(calls.at(-1).endsWith('/verify-email'));
    await deliver(env, 'challenge', 'owner@example.invalid', { firstname: 'Test', lastname: 'Owner' });
    assert.equal(created, true);
    assert.equal(saved, true);
    assert.ok(calls.at(-1).endsWith('/verify-email'));
    assert.equal(calls.filter(url => url.endsWith('/api/contacts')).length, 1);
  } finally { globalThis.fetch = original; }
});

test('email service failures and missing request IDs return actionable errors', async () => {
  const original = globalThis.fetch;
  const oldError = console.error;
  console.error = () => {};
  try {
    for (const status of [500, 200]) {
      globalThis.fetch = async url => url.endsWith('/by-email')
        ? Response.json({ contacts: [{ _id: 'contact123', email: ['owner@example.invalid'] }] })
        : Response.json({}, { status });
      await assert.rejects(deliver({ APTLY_API_KEY: 'test' }, 'challenge', 'owner@example.invalid', null),
        error => error.status === 502 && error.message.includes('could not request a verification email'));
    }
  } finally { globalThis.fetch = original; console.error = oldError; }
});
