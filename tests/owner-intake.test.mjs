import test from 'node:test';
import assert from 'node:assert/strict';
import {startOwnerIntake, ownerIntakeState, updateOwnerIntake} from '../functions/_lib/owner-intake.js';
const board='iR26Sp874uyGEWF66';
function setup(t, existing=null) {
 let record=null,draft=null,submitted=false;
 let card=existing; let contact={_id:'verified12345',firstname:'Alex',lastname:'Owner',email:'owner@example.invalid',phone:[{number:'3035551111',type:'mobile'},{number:'3035552222',type:'work'}]};
 const writes=[];
 const DB={async batch(statements){return Promise.all(statements.map(s=>s.run()));},prepare(sql){return {values:[],bind(...v){this.values=v;return this;},async all(){return {results:[]};},async first(){if(sql.includes('owner_intakes'))return record;if(sql.includes('drafts'))return draft;return null;},async run(){let changes=1;const v=this.values;if(sql.includes('INSERT INTO owner_intakes')){if(record)changes=0;else record={card_id:null};}else if(sql.includes('UPDATE owner_intakes SET card_id'))record.card_id=v[0];else if(sql.includes('INSERT INTO drafts')||sql.includes('UPDATE drafts SET')){if(submitted)changes=0;else draft={step:v[0],furthest:v[1],answers:v[2],saved_at:v[3],revision:(draft?.revision||0)+1};}else if(sql.includes('DELETE FROM drafts WHERE property_id'))draft=null;else if(sql.includes('INSERT INTO submissions')){if(submitted)changes=0;else submitted=true;}return {meta:{changes}};}};}};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const body=options.body?JSON.parse(options.body):null;
  if(url.endsWith('/contacts/by-email'))return Response.json({contacts:[contact]});
  if(url.endsWith('/contacts')){writes.push({kind:'contact',body});contact={...contact,...body};return Response.json({data:contact});}
  assert.ok(url.includes('/board/'+board),'must use new owner board');
  if(url.endsWith('/list'))return Response.json({data:card?[card]:[]});
  if(options.method==='POST'){writes.push({kind:'card',body});card={...card,...body,_id:card?._id||'ownercard12345'};}
  return Response.json({data:card});
 });
 return {env:{APTLY_API_KEY:'test',DB},session:{contactIds:['verified12345'],email:contact.email},writes,get card(){return card;},get contact(){return contact;}};
}
const answers={legalName:'Example Owner LLC',contactName:'Alex Morgan',contactPhone:'3035553333',paymentMethod:'ACH',mailingStreet:'10 Example Street',mailingCity:'Boulder',mailingState:'CO',mailingZip:'80302'};

test('new owner creates exactly one owner card and resumes a saved draft',async t=>{
 const s=setup(t);const first=await startOwnerIntake(s.env,s.session);assert.equal(first.status,'open');assert.equal(s.card.ownerPrimaryContact._id,'verified12345');assert.equal(s.card.stage,'Awaiting owner information');
 const saved=await updateOwnerIntake(s.env,s.session,{revision:0,answers},false);assert.equal(saved.draft.revision,1);assert.equal(saved.draft.answers.legalName,answers.legalName);
 const resumed=await startOwnerIntake(s.env,s.session);assert.equal(resumed.draft.answers.paymentMethod,'ACH');assert.equal(s.writes.filter(w=>w.kind==='card').length,1);
 await assert.rejects(updateOwnerIntake(s.env,s.session,{revision:0,answers},true),{status:409});
});
test('submission maps owner and contact fields while rejecting browser authority over staff review',async t=>{
 const s=setup(t);await startOwnerIntake(s.env,s.session);
 const result=await updateOwnerIntake(s.env,s.session,{revision:0,answers:{...answers,achAuthorizationStatus:'Approved',ownerPrimaryContact:{_id:'attacker123'},stage:'Onboarded',email:'other@example.com'}},true);
 assert.equal(result.status,'submitted');assert.equal(s.card.ownerLegalName,answers.legalName);assert.equal(s.card.ownerMailingAddress.city,'Boulder');assert.equal(s.card.ownerPaymentMethod,'ACH');assert.equal(s.card.stage,'Ready for review');assert.equal(s.card.achAuthorizationStatus,'Not requested');assert.equal(s.card.ownerPrimaryContact._id,'verified12345');assert.equal(s.contact.email,'owner@example.invalid');assert.equal(s.contact.lastname,'Morgan');assert.equal(s.contact.phone[1].number,'3035552222');
 const count=s.writes.length;await updateOwnerIntake(s.env,s.session,{revision:0,answers},true);assert.equal(s.writes.length,count);
});
test('staff-linked owner is reused, and ambiguous or unlinked contacts cannot submit',async t=>{
 const existing={_id:'staffcard12345',ownerPrimaryContact:{_id:'verified12345'},stage:'Awaiting owner information',ownerLegalName:'Existing LLC'};
 const s=setup(t,existing);assert.equal((await ownerIntakeState(s.env,s.session)).status,'open');assert.equal((await startOwnerIntake(s.env,s.session)).status,'open');assert.equal(s.writes.length,0);
 await assert.rejects(startOwnerIntake(s.env,{...s.session,contactIds:['a','b']}),{status:403});
 await assert.rejects(updateOwnerIntake(s.env,{...s.session,contactIds:['other12345']},{revision:0,answers},true),{status:403});
 await assert.rejects(updateOwnerIntake(s.env,s.session,{revision:0,answers:{...answers,mailingCity:''}},true),{status:422});
});
