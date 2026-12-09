import { cleanAnswers, maxFilesPerField, steps, validateStep } from '../../schema.mjs';
import {
  AptlyError, contactsByEmail, getCard, listCards, propertyBoardId, saveCard,
} from './aptly.js';
import {
  addDraftFile, claimSubmission, draftFiles, failSubmission, finishSubmission,
  getDraft, getSubmission, reopenSubmission, saveDraft,
} from './db.js';
import { HttpError, unavailableError } from './http.js';
import {
  buildEngagement, initialAnswers, existingFiles, pendingDocuments,
  proposeSubmission, stages,
} from './mapping.js';

import { ownerBoardId, fieldKey } from './aptly.js';
import { personIds } from './mapping.js';
import { ownerIntakeState } from './owner-intake.js';
import { claimOwnerIntake, ownerIntakeRecord, recordOwnerIntake, allow } from './db.js';

const text = value => typeof value === 'string' ? value : '';
export const ownerLinkKey = env => fieldKey(env, propertyBoardId(env), 'Owner Onboarding', env.APTLY_OWNER_RELATION_FIELD || '3TKbQRDLq3SuEvNxJ');
const ready = owner => owner && !owner.archived && ['Ready for review', 'Onboarded'].includes(owner.stage);
const available = card => card && !card.archived && stages.propertyListed.includes(card.stage);
const relationIds = (card, key) => [].concat(card[key] ?? []).map(v => typeof v === 'string' ? v : v?._id).filter(Boolean);

async function ownersFor(env, contactIds) {
  const result = new Map();
  for (const contactId of contactIds) {
    const cards = await listCards(env, ownerBoardId(env), [{ fieldUuid: 'ownerPrimaryContact', operator: 'equal', value: { _id: contactId } }]);
    for (const card of cards) if (ready(card) && personIds(card.ownerPrimaryContact).includes(contactId)) result.set(card._id, card);
  }
  return result;
}
export async function findCases(env, contactIds) {
  const owners = await ownersFor(env, contactIds);
  if (!owners.size) return [];
  const key = await ownerLinkKey(env);
  const properties = await listCards(env, propertyBoardId(env), [{fieldUuid:'stage',operator:'anyIn',value:stages.propertyListed}]);
  return properties.filter(available).flatMap(property => {
    const ids = relationIds(property,key);
    const owner = ids.length === 1 && owners.get(ids[0]);
    return owner ? [{property,owner}] : [];
  });
}
const addressLine = a => [a?.street,a?.unit,a?.city].filter(Boolean).join(', ');
export const caseSummary = ({ property, owner }) => ({id:property._id,address:addressLine(property.propertyAddress)||'New property',ownerName:owner.ownerLegalName,status:property.stage===stages.review?'submitted':property.stage==='Corrections needed'?'corrections':'open'});
export async function loadCase(env, session, propertyId) {
  let property, owner;
  try {
    property = await getCard(env, propertyBoardId(env), propertyId);
    if (!available(property)) throw unavailableError();
    const ids = relationIds(property, await ownerLinkKey(env));
    // Fail closed for ambiguous relationships; the portal always creates exactly one parent.
    if (ids.length !== 1) throw unavailableError();
    owner = await getCard(env, ownerBoardId(env), ids[0]);
  } catch(error) {
    if(error instanceof AptlyError && [403,404].includes(error.status)) throw unavailableError();
    throw error;
  }
  const contactId = personIds(owner?.ownerPrimaryContact).find(id => session.contactIds.includes(id));
  if(!ready(owner) || !contactId) throw unavailableError();
  const contact = (await contactsByEmail(env,session.email)).find(c=>c._id===contactId);
  if(!contact) throw unavailableError();
  const engagement = buildEngagement({owner,property,contact,ownerEditable:false});
  engagement.owner.contact.email = session.email;
  return {property,owner,contact,contactId,ownerEditable:false,engagement};
}
export async function startProperty(env, session, input) {
  const intake = await ownerIntakeState(env, session);
  if(intake.status !== 'submitted' || !['Ready for review','Onboarded'].includes(intake.stage)) throw new HttpError(409,'Complete your owner information before adding a property.');
  const owners = await ownersFor(env,session.contactIds);
  if(owners.size !== 1) throw new HttpError(409,'Ask Peak to confirm which owner record should be linked.');
  const [owner] = owners.values();
  const requestId = input?.requestId;
  if(typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(requestId)) throw new HttpError(400,'Start a new property from My Properties.');
  const board = propertyBoardId(env), key = await ownerLinkKey(env);
  const claimBoard = 'property-start:'+board, claimContact = owner._id+':'+requestId;
  const prior = await ownerIntakeRecord(env,claimBoard,claimContact);
  if(prior?.card_id) return loadCase(env,session,prior.card_id);
  // Recover an upstream success whose response was lost without duplicating the card.
  const existing = (await findCases(env,session.contactIds)).find(c=>c.property.propertyPortalRequestId===requestId && c.owner._id===owner._id);
  if(existing) { await claimOwnerIntake(env,claimBoard,claimContact); await recordOwnerIntake(env,claimBoard,claimContact,existing.property._id); return loadCase(env,session,existing.property._id); }
  if(!(await allow(env,'new-property:'+owner._id,20,86400000))) throw new HttpError(429,'Too many property requests today. Contact Peak for help.');
  if(!(await claimOwnerIntake(env,claimBoard,claimContact))) throw new HttpError(409,'Your property is being created. Try again shortly.');
  const card = await saveCard(env,board,{name:'New property onboarding',stage:'Awaiting property information',[key]:[{_id:owner._id}],propertyPortalRequestId:requestId});
  if(!card?._id) throw new HttpError(503,'Your property is being checked. Try again shortly.');
  await recordOwnerIntake(env,claimBoard,claimContact,card._id);
  return loadCase(env,session,card._id);
}

// A case sent back for corrections starts with every step open, so the owner can go straight to what changed.
const startingStep = property => (property.stage === 'Corrections needed' ? steps.length - 1 : 0);
const freshDraft = (answers, property) => ({ answers, step: 0, furthestStep: startingStep(property), revision: 0, savedAt: null });

/** Everything the portal needs to draw one case. Saved answers replace the card's values. */
export async function caseState(env, found) {
  const { property, owner, engagement, ownerEditable } = found;
  const saved = await getDraft(env, property._id);
  const base = initialAnswers({ engagement, property });
  const draft = saved ?? freshDraft(base, property);
  draft.answers = { ...draft.answers, contactEmail: engagement.owner.contact.email };
  draft.files = await draftFiles(env, property._id);
  const submitted = property.stage === stages.review;
  const submission = submitted ? await getSubmission(env, property._id) : null;
  const corrections = property.stage === 'Corrections needed' ? {
    property: text(property.propertyReviewCorrections),
    owner: ownerEditable && owner.stage === 'Corrections needed' ? text(owner.ownerIntakeCorrections) : '',
  } : null;
  return {
    engagement, draft, existingFiles: existingFiles(property), documents: pendingDocuments(owner), corrections,
    // followUps is null when the record of what was asked is missing, so the owner is not told "nothing outstanding".
    receipt: submitted ? { receivedAt: submission?.submittedAt || property.propertyIntakeSubmittedAt || null, followUps: submission?.status === 'done' ? submission.followUps.map(({ reason }) => ({ reason })) : null } : null,
  };
}

const conflict = 'A newer draft is saved. Your current edits are still on screen. Open the latest draft in another tab to review both versions.';

/** Saves the draft, enforcing step order and the revision the browser last saw. */
export async function storeDraft(env, found, input) {
  const { property, engagement } = found;
  if (property.stage === stages.review) throw new HttpError(409, 'This onboarding has already been submitted.');
  const saved = await getDraft(env, property._id);
  const revision = saved?.revision ?? 0;
  if (input.revision !== revision) throw new HttpError(409, conflict);
  const answers = { ...cleanAnswers(input.answers), contactEmail: engagement.owner.contact.email };
  const step = input.step;
  if (!Number.isInteger(step) || step < 0 || step >= steps.length) throw new HttpError(400, 'Select a valid onboarding step.');
  const furthest = saved?.furthestStep ?? startingStep(property);
  if (step > furthest && (!input.advance || step !== furthest + 1)) throw new HttpError(400, 'Continue through the onboarding steps in order.');
  if (input.advance && step - 1 >= 0) {
    const errors = validateStep(step - 1, engagement, answers);
    if (Object.keys(errors).length) throw new HttpError(422, 'Review the highlighted fields.', { step: step - 1, errors });
  }
  await reopenSubmission(env, property._id);
  const stored = await saveDraft(env, property._id, revision, { step, furthestStep: Math.max(furthest, step), answers }, { blockDuringSubmission: true });
  if (!stored) throw new HttpError(409, conflict);
}

/** Remembers an upload (already attached to the property card) as part of the owner's draft. */
export async function recordUpload(env, propertyId, field, file, { multiple }) {
  const added = await addDraftFile(env, propertyId, field, file, { multiple, limit: maxFilesPerField });
  if (!added) throw new HttpError(409, `You can attach up to ${maxFilesPerField} files here.`);
}

/** Save typed property fields; owner identity and internal approval fields are never accepted from the browser. */
export async function submitCase(env, found, input) {
  const { property, owner, contactId, engagement, ownerEditable } = found;
  if (property.stage === stages.review) return;
  const saved = await getDraft(env, property._id);
  if (input.revision !== (saved?.revision ?? 0)) throw new HttpError(409, conflict);
  const answers = { ...cleanAnswers(input.answers), contactEmail: engagement.owner.contact.email };
  for (const number of steps.keys()) {
    const errors = validateStep(number, engagement, answers);
    if (Object.keys(errors).length) throw new HttpError(422, 'Review the highlighted fields.', { step: number, errors });
  }
  const files = await draftFiles(env, property._id);
  const now = new Date().toISOString();
  const plan = proposeSubmission({ engagement, answers, files, property, owner, ownerEditable, documents: pendingDocuments(owner), now });
  const prior = await getSubmission(env, property._id);
  if (prior?.status === 'done') await reopenSubmission(env, property._id);
  if (!(await claimSubmission(env, property._id))) throw new HttpError(409, 'Your submission is already being processed. Wait a moment, then refresh this page.');
  try {
    // Recheck ownership and stage just before writing. This also makes a retry after a lost response safe.
    const freshCase = await loadCase(env, { contactIds: [contactId], email: engagement.owner.contact.email }, property._id);
    const fresh = freshCase.property;
    if (freshCase.owner._id !== owner._id) throw unavailableError();
    if (fresh.stage !== stages.review) {
      if ((await getDraft(env, property._id))?.revision !== saved?.revision) throw new HttpError(409, conflict);
      const freshPlan = proposeSubmission({ engagement: freshCase.engagement, answers, files, property: fresh, owner: freshCase.owner, ownerEditable: false, documents: pendingDocuments(freshCase.owner), now });
      await saveCard(env, propertyBoardId(env), { _id: property._id, ...freshPlan.propertyChanges, name: addressLine(freshPlan.propertyChanges.propertyAddress) || fresh.name, portalFollowUps: freshPlan.followUpText || null });
    }
  } catch (error) {
    await failSubmission(env, property._id).catch(() => {});
    if (error instanceof HttpError) throw error;
    console.error('portal error', 'SubmitFailed', error?.status ?? '', error?.label ?? '');
    throw new HttpError(502, 'Your answers could not be saved. Nothing was lost. Please try again.');
  }
  await finishSubmission(env, property._id, now, plan.followUps);
  // Retain the submitted answers for a staff-requested corrections round.
}
