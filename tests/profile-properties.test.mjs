import test from 'node:test';
import assert from 'node:assert/strict';
import { updateProfile } from '../functions/_lib/profile.js';
import { managedProperties } from '../functions/_lib/properties.js';
const env = { APTLY_API_KEY: 'test', APTLY_API_BASE: 'https://mock.test' };

test('profile updates only a verified contact and preserves other phone metadata', async t => {
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/by-email')) return Response.json({ contacts: [{_id:'owner12345', firstname:'Alex', lastname:'Owner', phone:[{number:'1111111111',type:'Mobile'}, {number:'2222222222',type:'Work'}]}] });
    writes.push(JSON.parse(options.body)); return Response.json({data: {}});
  });
  const session = {email:'owner@example.com',contactIds:['owner12345']};
  const input = {id:'owner12345',firstname:'Alex',lastname:'Morgan',phone:'303-555-0123',email:'attacker@example.com',contactType:'Admin'};
  await updateProfile(env,session,input);
  assert.deepEqual(writes,[{_id:'owner12345',firstname:'Alex',lastname:'Morgan',phone:[{number:'303-555-0123',type:'Mobile'},{number:'2222222222',type:'Work'}]}]);
  await assert.rejects(updateProfile(env, session, {...input,id:'other12345'}), {status:403});
  await assert.rejects(updateProfile(env, session, {...input,phone:'nope'}), {status:400});
  assert.equal(writes.length,1);
});

test('managed property results exclude unrelated, inactive, archived and tenant-only records', async t => {
  const unit={_id:'unit12345',owners:[{_id:'owner12345'}],address:{address:'10 Example St',address2:'Unit 2',city:'Boulder',stateCode:'CO',postalCode:'80302'},stage:'Occupied',beds:2,baths:1};
  t.mock.method(globalThis,'fetch', async()=>Response.json({data:[unit,{...unit,_id:'other12345',owners:[{_id:'otherOwner'}]},{...unit,_id:'old12345',active:false},{...unit,_id:'archived12345',archived:true},{...unit,_id:'tenant12345',owners:[],tenants:[{_id:'owner12345'}]}]}));
  const result=await managedProperties(env,['owner12345','owner12345']);
  assert.equal(result.length,1);
  assert.deepEqual(Object.keys(result[0]).sort(),['id','address','status','beds','baths'].sort());
  assert.equal(result[0].address,'10 Example St, Unit 2, Boulder, CO, 80302');
});
