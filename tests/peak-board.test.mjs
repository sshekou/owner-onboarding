import test from 'node:test';
import assert from 'node:assert/strict';
import { accessible, fields, linkedContactIds, normalizeCase, submissionChanges } from '../functions/_lib/peak-board.js';
import { apiToken, propertyBoardId } from '../functions/_lib/aptly.js';
import { seal, unseal } from '../functions/_lib/crypto.js';
import { findCases, loadCase } from '../functions/_lib/cases.js';

test('Doppler key is used for API calls and session signing', async () => {
  const env = { APTLY_API_KEY: 'peak-test-key' };
  assert.equal(apiToken(env), env.APTLY_API_KEY);
  assert.equal(propertyBoardId(env), 'kxntc7pGLhv43drMA');
  const token = await seal(env, 'session', { exp: Date.now() + 10000, contactIds: ['owner1'] });
  assert.deepEqual((await unseal(env, 'session', token)).contactIds, ['owner1']);
  assert.equal(await unseal({ APTLY_API_KEY: 'other-account' }, 'session', token), null);
});
test('only explicit owners can see active onboarding records', () => {
  const card = { stage: 'Collecting Info', [fields.primary]: { _id: 'primary' },
    [fields.owners]: [{ _id: 'owner' }], [fields.coOwners]: [{ _id: 'coowner' }], relatedContacts: [{ _id: 'vendor' }] };
  assert.deepEqual(linkedContactIds(card), ['primary', 'owner', 'coowner']);
  assert.equal(accessible(card), true);
  assert.equal(accessible({ ...card, stage: 'Canceled' }), false);
  assert.equal(accessible({ ...card, archived: true }), false);
  assert.equal(normalizeCase({ ...card, stage: 'Info Received' }).property.stage, 'Ready for review');
});
test('Peak address schema is normalized for the wizard', () => {
  const result = normalizeCase({ address: { address: '123 Test St', city: 'Boulder', stateCode: 'CO', postalCode: '80301' } });
  assert.equal(result.property.propertyAddress.street, '123 Test St');
  assert.equal(result.property.propertyAddress.zip, '80301');
});
test('submission preserves notes, escapes input, and uses Peak fields and stages', () => {
  const raw = { _id: 'testcard', description: '<p>Staff notes</p>', [fields.primary]: { _id: 'primary' } };
  const engagement = { owner: { relationship: 'new', contact: { email: 'test@example.invalid' } } };
  const answers = { contactName: '<script>bad</script>', contactEmail: 'test@example.invalid', propertyOccupancy: 'Vacant', propertyHasAssociation: 'No', mailingStreet: '123 Test', mailingCity: 'Boulder', mailingState: 'CO', mailingZip: '80301' };
  const result = submissionChanges({ raw, engagement, answers, files: {}, followUps: [], contactId: 'primary', now: '2026-12-09' });
  assert.ok(result.description.startsWith(raw.description));
  assert.ok(result.description.includes('&lt;script&gt;'));
  assert.ok(!result.description.includes('<script>'));
  assert.equal(result.stage, 'Info Received');
  assert.equal(result[fields.complete], 'Yes');
  assert.equal(result[fields.mailing].city, 'Boulder');
  assert.equal(result[fields.primary], undefined);
  const coowner = submissionChanges({ raw, engagement, answers, files: {}, followUps: [], contactId: 'coowner', now: '2026-12-09' });
  assert.equal(coowner[fields.mailing], undefined);
});

test('case lookup rechecks ownership even if the upstream filter returns unrelated cards', async () => {
  const originalFetch = globalThis.fetch;
  const own = { _id: 'ownedcard123', stage: 'Collecting Info', [fields.owners]: [{ _id: 'owner123456' }] };
  const other = { _id: 'othercard123', stage: 'Collecting Info', [fields.primary]: { _id: 'someoneelse' } };
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith('/list')) return Response.json({ data: [own, other] });
    if (url.endsWith('/by-email')) return Response.json({ contacts: [{ _id: 'owner123456', email: ['test@example.invalid'] }] });
    return Response.json({ data: url.endsWith(own._id) ? own : other });
  };
  try {
    const env = { APTLY_API_KEY: 'test' };
    assert.deepEqual((await findCases(env, ['owner123456'])).map(c => c.property._id), [own._id]);
    const session = { contactIds: ['owner123456'], email: 'test@example.invalid' };
    assert.equal((await loadCase(env, session, own._id)).property._id, own._id);
    await assert.rejects(loadCase(env, session, other._id), e => e.status === 403);
    assert.ok(requests.every(r => r.options.headers['x-token'] === 'test'));
  } finally { globalThis.fetch = originalFetch; }
});
