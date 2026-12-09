import test from 'node:test';
import assert from 'node:assert/strict';
import { portalEntry } from '../portal-entry.mjs';
import { ownerPortfolios } from '../functions/_lib/portfolios.js';

test('unfinished onboarding takes priority over submitted requests on login and reload', () => {
  assert.deepEqual(portalEntry([{id:'new',status:'open'}]), {screen:'onboarding',caseId:'new'});
  assert.deepEqual(portalEntry([{id:'done',status:'submitted'},{id:'resume',status:'open'}]), {screen:'onboarding',caseId:'resume'});
  const unfinished=[{id:'first',status:'open'},{id:'second',status:'corrections'}];
  assert.deepEqual(portalEntry([{id:'done',status:'submitted'},...unfinished]), {screen:'chooser',cases:unfinished});
  assert.deepEqual(portalEntry([{id:'done',status:'submitted'}]), {screen:'properties'});
  assert.deepEqual(portalEntry([]), {screen:'properties'});
});

test('profile portfolio context only exposes explicitly owned portfolios and safe fields', async t => {
  const owner='verifiedOwner123';
  const card={_id:'portfolio123',name:'Owner portfolio',owners:[{_id:owner},{_id:'otherOwner123'}],balance:20000};
  t.mock.method(globalThis,'fetch',async()=>Response.json({data:[card,{...card,_id:'unrelated123',owners:[],relatedContacts:[{_id:owner}]},{...card,_id:'archived123',archived:true}]}));
  assert.deepEqual(await ownerPortfolios({APTLY_API_KEY:'test'},[owner]),[{id:'portfolio123',name:'Owner portfolio',contactIds:[owner]}]);
});
