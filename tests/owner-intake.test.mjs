import test from 'node:test';
import assert from 'node:assert/strict';
import { startOwnerIntake } from '../functions/_lib/owner-intake.js';
import { fields } from '../functions/_lib/peak-board.js';

test('verified new owner gets one linked case and resumes it on retry', async () => {
  const fetch = globalThis.fetch;
  let record = null;
  let card = null;
  let creates = 0;
  const DB = { batch: async () => [], prepare(sql) { return {
    values: [], bind(...values) { this.values = values; return this; },
    async first() { return record; },
    async run() {
      if (sql.includes('INSERT INTO owner_intakes')) { record ||= { card_id: null }; return { meta: { changes: 1 } }; }
      if (sql.includes('UPDATE owner_intakes SET card_id')) record.card_id = this.values[0];
      return { meta: { changes: 1 } };
    },
  }; } };
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/list')) return Response.json({ data: card ? [card] : [] });
    if (options.method === 'POST') {
      creates++;
      card = { ...JSON.parse(options.body), _id: 'newcase12345' };
      return Response.json({ data: card });
    }
    return Response.json({ data: card });
  };
  try {
    const env = { APTLY_API_KEY: 'test', DB };
    const session = { contactIds: ['verified12345'], email: 'owner@example.invalid' };
    assert.deepEqual(await startOwnerIntake(env, session), { status: 'case', caseId: 'newcase12345' });
    assert.equal(card[fields.primary]._id, 'verified12345');
    assert.equal(card.stage, 'Collecting Info');
    assert.equal(card[fields.relationship], 'New Owner');
    assert.equal(card.gENRnZ82EYNMeizRP, true);
    await startOwnerIntake(env, session);
    assert.equal(creates, 1);
    await assert.rejects(startOwnerIntake(env, { contactIds: ['a', 'b'] }), e => e.status === 403);
    assert.equal(creates, 1);
  } finally { globalThis.fetch = fetch; }
});
