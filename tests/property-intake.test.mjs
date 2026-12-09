import test from 'node:test';
import assert from 'node:assert/strict';
import {findCases,loadCase,storeDraft,submitCase,startProperty,caseState} from '../functions/_lib/cases.js';
import {cleanAnswers,groups,steps,validateStep} from '../schema.mjs';
import {proposeSubmission,initialAnswers} from '../functions/_lib/mapping.js';
import {forgetFields} from '../functions/_lib/aptly.js';
const ownerBoard='iR26Sp874uyGEWF66',propertyBoard='iaK4g9zZ2az7Ky6tt',link='3TKbQRDLq3SuEvNxJ';
const contact={_id:'contact00001',firstname:'Alex',lastname:'Example',email:'alex@example.invalid'};
const owner={_id:'ownercard001',ownerPrimaryContact:{_id:contact._id},ownerLegalName:'Example LLC',stage:'Ready for review'};
const property={_id:'property0001',stage:'Awaiting property information',[link]:[{_id:owner._id}]};
const session={contactIds:[contact._id],email:contact.email};
const answers={ownerConfirmed:'Yes',propertyStreet:'10 Example St',propertyCity:'Boulder',propertyState:'CO',propertyZip:'80301',propertyOccupancy:'Vacant',propertyHasAssociation:'No',propertySubmittedBy:'Alex Example',propertyInformationConfirmed:'Yes',propertyYearBuilt:'1990',propertyHeating:'Furnace\nHeat pump',propertyAppliances:'Refrigerator\nDishwasher',propertyPetsDogs:'Yes',propertyPetsDogsCount:'2',propertyDocumentLeases:'Will send later',hoaContactName:'Injected hidden contact',stage:'Onboarded',ownerPrimaryContact:{_id:'attacker'},achAuthorizationStatus:'Approved'};
function setup(t,{properties=[property],owners=[owner]}={}) {
 forgetFields(); const cards=new Map([...owners,...properties].map(c=>[c._id,structuredClone(c)]));
 const drafts=new Map(),claims=new Map(),submissions=new Map(),writes=[];
 const DB={async batch(ss){return Promise.all(ss.map(s=>s.run()));},prepare(sql){return {v:[],bind(...v){this.v=v;return this;},async all(){return {results:[]};},async first(){const v=this.v;if(sql.includes('owner_intakes'))return claims.get(v.join('|'))??null;if(sql.includes('drafts'))return drafts.get(v[0])??null;if(sql.includes('submissions'))return submissions.get(v[0])??null;return null;},async run(){const v=this.v;let changes=1;
  if(sql.includes('INSERT INTO owner_intakes')){const k=v.slice(0,2).join('|');if(claims.has(k))changes=0;else claims.set(k,{card_id:null});}
  else if(sql.includes('UPDATE owner_intakes SET card_id'))claims.get(v.slice(1).join('|')).card_id=v[0];
  else if(sql.includes('INSERT INTO drafts')||sql.includes('UPDATE drafts SET')){const k=v[5],d=drafts.get(k);if(submissions.get(k)?.status==='pending'||(sql.includes('INSERT INTO drafts')&&d)||(sql.includes('UPDATE drafts')&&d?.revision!==v[6]))changes=0;else drafts.set(k,{step:v[0],furthest:v[1],answers:v[2],saved_at:v[3],revision:(d?.revision||0)+1});}
  else if(sql.includes('INSERT INTO submissions')){if(submissions.get(v[0])?.status==='pending')changes=0;else submissions.set(v[0],{status:'pending'});}
  else if(sql.includes("SET status = 'done'"))submissions.set(v[2],{status:'done',submitted_at:v[0],follow_ups:v[1]});
  else if(sql.includes("SET status = 'failed'"))submissions.set(v[0],{status:'failed'});
  else if(sql.includes('DELETE FROM submissions')){if(submissions.get(v[0])?.status==='done')submissions.delete(v[0]);}
  return {meta:{changes}};
 }}}};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('/api/schema/'))return Response.json({data:[{key:link,label:'Owner Onboarding'}]});
  if(url.endsWith('/contacts/by-email'))return Response.json({contacts:[contact]});
  const body=options.body?JSON.parse(options.body):{};
  const isOwner=url.includes('/board/'+ownerBoard);
  assert.ok(isOwner||url.includes('/board/'+propertyBoard),'only dedicated Peak boards');
  if(url.endsWith('/list'))return Response.json({data:[...cards.values()].filter(c=>isOwner?Boolean(c.ownerPrimaryContact):!c.ownerPrimaryContact)});
  if(options.method==='POST'){const id=body._id||'createdprop'+(writes.length+1);writes.push({board:isOwner?ownerBoard:propertyBoard,body});cards.set(id,{...cards.get(id),...body,_id:id});return Response.json({data:cards.get(id)});}
  const card=cards.get(url.split('/').at(-1));return Response.json({data:card},{status:card?200:404});
 });
 return {env:{APTLY_API_KEY:'test',DB},cards,writes,drafts};
}
test('one owner sees multiple linked properties; unrelated, ambiguous and archived cards fail closed',async t=>{
 const second={...property,_id:'property0002'},foreign={...property,_id:'property0003',[link]:[{_id:'foreignowner'}]},ambiguous={...property,_id:'property0004',[link]:[{_id:owner._id},{_id:'foreignowner'}]},archived={...property,_id:'property0005',archived:true};
 const f=setup(t,{properties:[property,second,foreign,ambiguous,archived]});
 assert.deepEqual((await findCases(f.env,session.contactIds)).map(c=>c.property._id),[property._id,second._id]);
 for(const c of [foreign,ambiguous,archived])await assert.rejects(loadCase(f.env,session,c._id),e=>e.status===403);
 assert.equal((await loadCase(f.env,session,second._id)).owner._id,owner._id);
 f.cards.get(owner._id).ownerPrimaryContact={_id:'someoneelse'};
 await assert.rejects(loadCase(f.env,session,second._id),e=>e.status===403);
});
test('property drafts resume and submission writes typed fields only to child, preserving owner and staff fields',async t=>{
 const f=setup(t);let found=await loadCase(f.env,session,property._id);
 await storeDraft(f.env,found,{answers,step:0,revision:0});
 const state=await caseState(f.env,found);assert.equal(state.draft.answers.propertyHeating,'Furnace\nHeat pump');
 await assert.rejects(storeDraft(f.env,found,{answers,step:0,revision:0}),e=>e.status===409);
 await submitCase(f.env,found,{answers,revision:1});
 const write=f.writes.at(-1);assert.equal(write.board,propertyBoard);assert.equal(write.body.propertyYearBuilt,1990);assert.deepEqual(write.body.propertyHeating,['Furnace','Heat pump']);assert.equal(write.body.propertyAppliances,'Refrigerator\nDishwasher');assert.equal(write.body.stage,'Ready for review');
 for(const key of [link,'ownerPrimaryContact','achAuthorizationStatus','hoaContactName'])assert.equal(write.body[key],undefined);
 assert.equal(f.writes.filter(w=>w.board===ownerBoard).length,0);
 assert.ok(write.body.portalFollowUps.includes('Current tenant leases'));
 found=await loadCase(f.env,session,property._id);await submitCase(f.env,found,{answers,revision:1});assert.equal(f.writes.length,1);
});
test('submit rechecks parent ownership after draft loaded',async t=>{
 const f=setup(t);const found=await loadCase(f.env,session,property._id);
 f.cards.get(property._id)[link]=[{_id:'foreignowner'}];
 await assert.rejects(submitCase(f.env,found,{answers,revision:0}),e=>e.status===403);
 assert.equal(f.writes.length,0);
});
test('property creation is retry-safe and always attaches exactly one verified owner',async t=>{
 const f=setup(t,{properties:[]});const requestId='12345678-1234-1234-1234-123456789abc';
 const first=await startProperty(f.env,session,{requestId});const repeat=await startProperty(f.env,session,{requestId});
 assert.equal(first.property._id,repeat.property._id);assert.equal(f.writes.length,1);assert.deepEqual(f.writes[0].body[link],[{_id:owner._id}]);
 const second=await startProperty(f.env,session,{requestId:'22345678-1234-1234-1234-123456789abc'});assert.notEqual(first.property._id,second.property._id);
 f.cards.get(owner._id).stage='Awaiting owner information';await assert.rejects(startProperty(f.env,session,{requestId:'32345678-1234-1234-1234-123456789abc'}),e=>e.status===409);
});
test('expanded schema validates all steps and drops unrecognized checklist choices',()=>{
 const clean=cleanAnswers({...answers,propertyHeating:'Furnace\nforged\nFurnace'});assert.equal(clean.propertyHeating,'Furnace');assert.equal(clean.stage,undefined);
 const engagement={owner:{relationship:'existing'}};
 for(let step=0;step<steps.length;step++)assert.deepEqual(validateStep(step,engagement,clean),{});
 assert.ok(validateStep(8,engagement,{...clean,propertyInformationConfirmed:''}).propertyInformationConfirmed);
 assert.ok(validateStep(1,engagement,{...clean,propertyYearBuilt:'1492'}).propertyYearBuilt);
 const keys=groups.flat(2).flatMap(g=>g.fields??[]).map(f=>f.key);assert.equal(new Set(keys).size,keys.length);
});

test('attachments merge by file ID and checklist mismatches become follow-ups',()=>{
 const engagement={owner:{relationship:'existing',legalName:'Example LLC',contact:{},mailing:{}},property:{}};
 const plan=proposeSubmission({engagement,answers:cleanAnswers({...answers,propertyDocumentLeases:'Attached',propertyDocumentEvictions:'Attached'}),files:{propertyLeaseFiles:[{id:'newfile1'}]},property:{propertyLeaseFiles:[{fileId:'oldfile1',name:'lease.pdf'}]},owner,ownerEditable:false,documents:[],now:'2026-12-09T00:00:00Z'});
 assert.deepEqual(plan.propertyChanges.propertyLeaseFiles,['oldfile1','newfile1']);
 assert.ok(plan.followUps.some(f=>f.reason.includes('Eviction orders and filings marked attached')));
 assert.ok(!plan.followUps.some(f=>f.reason.includes('Current tenant leases marked attached')));
});

test('every property form field maps to the verified board schema and belongs to a group',async()=>{
 const fs=await import('node:fs/promises');
 const fields=JSON.parse(await fs.readFile(new URL('../docs/aptly/property-onboarding-fields.json',import.meta.url)));
 const boardGroups=JSON.parse(await fs.readFile(new URL('../docs/aptly/property-onboarding-groups.json',import.meta.url)));
 const grouped=new Set(boardGroups.flatMap(g=>g.fieldUuids));
 for(const f of groups.slice(1).flatMap(g=>g.flatMap(s=>s.fields))){
   if(/^property(Street|Unit|City|State|Zip)$/.test(f.key))continue;
   const actual=fields.find(x=>x.uuid===f.key);assert.ok(actual, f.key+' missing on board');assert.ok(grouped.has(f.key), f.key+' is not grouped');
   if(f.type==='checklist'&&f.key!=='propertyAppliances')assert.equal(actual.type,'multiselect');
   if(f.type==='file')assert.equal(actual.type,f.multiple?'files':'file');
 }
});
