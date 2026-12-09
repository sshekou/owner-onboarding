// Run with Peak's server-side API key in the environment. Re-runnable: only adds missing fields.
import fs from 'node:fs/promises';
import {groups} from '../schema.mjs';
import {selectMappings} from '../functions/_lib/mapping.js';
const root=new URL('../docs/aptly/',import.meta.url);await fs.mkdir(root,{recursive:true});
async function api(board,path,method='GET',body){
 const r=await fetch(`https://core-api.getaptly.com/api/board/${board}/configuration/${path}`,{method,headers:{'x-token':process.env.APTLY_API_KEY,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const data=await r.json();if(!r.ok)throw new Error(JSON.stringify({board,path,status:r.status,error:data.error}));return data.data??data;
}
const board='iaK4g9zZ2az7Ky6tt';
const existing=await api(board,'fields'); const known=new Map(existing.map(f=>[f.uuid,f]));
const newFields=groups.slice(1).flatMap(step=>step.flatMap(s=>s.fields)).filter(f=>!/^property(Street|Unit|City|State|Zip)$/.test(f.key));
newFields.push({key:'propertyPortalRequestId',label:'Portal creation request',type:'text'});
for(const f of newFields){
 if(known.has(f.key))continue;
 const type=({text:'string',textarea:'text',checklist:'multiselect',select:'singleselect',file:f.multiple?'files':'file'})[f.type]||f.type;
 const body={uuid:f.key,name:f.label,type,optional:true,startCard:false};
 if(f.options)body.data=[...new Set(f.options.map(v=>selectMappings[f.key]?.[v]??v))].map(label=>({label}));
 const made=await api(board,'fields','POST',body);known.set(f.key,made);console.log('Added',f.key);
}
const assignments=new Map();
const assign=(name,keys)=>assignments.set(name,[...new Set(keys)]);
const keys=gs=>gs.flatMap(s=>s.fields).map(f=>f.key).filter(k=>known.has(k));
assign('Property details',['3TKbQRDLq3SuEvNxJ','propertyAddress',...keys(groups[1])]);
assign('Inspection and access',keys(groups[2]));
assign('Home features and maintenance',keys(groups[3]));
assign('Utilities',keys([groups[4][0]]));
assign('Exterior and service coverage',keys(groups[4].slice(1)));
assign('Association details and contacts',[...keys(groups[5]),'propertyAssociationContact','hoaContacts']);
assign('Insurance and services',keys(groups[6].slice(0,2)));
assign('Pet preferences',keys(groups[6].slice(2)));
assign('Property documents',keys([groups[7][0]]));
assign('Rent-ready preparation',keys(groups[7].slice(1)));
assign('Submission and review',[...keys(groups[8]),'propertyIntakeSubmittedAt','propertyReviewCorrections','portalFollowUps','propertyPortalRequestId']);
const allAssigned=new Set([...assignments.values()].flat());
// Retain any pre-existing custom fields that weren't part of the reference.
const existingGroups=await api(board,'groups');
for(const g of existingGroups){for(const k of g.fieldUuids||[]) if(!allAssigned.has(k)) {const list=assignments.get(g.name)||[];list.push(k);assignments.set(g.name,list);allAssigned.add(k);}}
for(const [name,fieldUuids] of assignments){const found=existingGroups.find(g=>g.name===name);await api(board,'groups'+(found?'/'+found.uuid:''),found?'PUT':'POST',{name,fieldUuids});}
await api(board,'start-card-order','PUT',{order:['0974d17253c54b379439c8743fcf8ba5','3TKbQRDLq3SuEvNxJ','propertyAddress','stage']});
const owner='iR26Sp874uyGEWF66';const ownerFields=await api(owner,'fields');const ownerGroups=await api(owner,'groups');
const extras=[{uuid:'ownerCoOwnerName',name:'Co-owner name',type:'string',group:'Owner details'},{uuid:'ownerMailingCountry',name:'Mailing country',type:'string',group:'Owner details'},{uuid:'ownerEntityDocuments',name:'Entity formation documents',type:'files',group:'Entity and management agreement'}];
for(const {group,...f} of extras){if(!ownerFields.some(x=>x.uuid===f.uuid))await api(owner,'fields','POST',{...f,optional:true,startCard:false});const g=ownerGroups.find(g=>g.name===group);if(!g.fieldUuids.includes(f.uuid))g.fieldUuids.push(f.uuid);}
for(const g of ownerGroups)await api(owner,'groups/'+g.uuid,'PUT',{name:g.name,description:g.description,fieldUuids:g.fieldUuids});
for(const [id,prefix] of [[board,'property'],[owner,'owner']])for(const part of ['fields','groups'])await fs.writeFile(new URL(prefix+'-onboarding-'+part+'.json',root),JSON.stringify(await api(id,part),null,2));
console.log('Configured field groups and saved verified schemas.');
