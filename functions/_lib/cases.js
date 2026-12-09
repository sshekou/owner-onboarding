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

import { accessible, fields, linkedContactIds, normalizeCase, ownerFields, submissionChanges } from './peak-board.js';

export async function findCases(env, contactIds) {
  const found = new Map();
  for (const contactId of contactIds) {
    for (const fieldUuid of ownerFields) {
      const cards = await listCards(env, propertyBoardId(env), [{ fieldUuid, operator: 'equal', value: { _id: contactId } }]);
      for (const card of cards) {
        if (accessible(card) && linkedContactIds(card).includes(contactId)) found.set(card._id, normalizeCase(card));
      }
    }
  }
  return [...found.values()];
}

const addressLine = address => [address?.street, address?.unit, address?.city].filter(Boolean).join(', ');
export const caseSummary = ({ property, owner }) => ({
  id: property._id, address: addressLine(property.propertyAddress) || 'Property', ownerName: owner.ownerLegalName,
  status: property.stage === stages.review ? 'submitted' : 'open',
});

export async function loadCase(env, session, propertyId) {
  let raw;
  try { raw = await getCard(env, propertyBoardId(env), propertyId); }
  catch (error) {
    if (error instanceof AptlyError && [403, 404].includes(error.status)) throw unavailableError();
    throw error;
  }
  if (!accessible(raw)) throw unavailableError();
  const contactId = linkedContactIds(raw).find(id => session.contactIds.includes(id));
  if (!contactId) throw unavailableError();
  const contact = (await contactsByEmail(env, session.email)).find(candidate => candidate._id === contactId);
  if (!contact) throw unavailableError();
  const { property, owner } = normalizeCase(raw, contact);
  const ownerEditable = raw[fields.relationship] === 'New Owner';
  return { raw, property, owner, contact, contactId, ownerEditable,
    engagement: buildEngagement({ owner, property, contact, ownerEditable }) };
}

// A case sent back for corrections starts with every step open, so the owner can go straight to what changed.
const startingStep = property => (property.stage === 'Corrections needed' ? steps.length - 1 : 0);
const freshDraft = (answers, property) => ({ answers, step: 0, furthestStep: startingStep(property), revision: 0, savedAt: null });

/** Everything the portal needs to draw one case. Saved answers replace the card's values. */
export async function caseState(env, found) {
  const { property, owner, engagement, ownerEditable } = found;
  const saved = await getDraft(env, property._id);
  const hoa = [].concat(property.hoaContacts ?? [])[0];
  const base = initialAnswers({ engagement, property, hoaContact: hoa ? { fullName: hoa.name } : null });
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

/** Save the complete response to Peak's existing Onboarding Notes and advance its own workflow. */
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
  const plan = proposeSubmission({ engagement, answers, files, property, owner, ownerEditable, documents: [], now });
  const prior = await getSubmission(env, property._id);
  if (prior?.status === 'done') await reopenSubmission(env, property._id);
  if (!(await claimSubmission(env, property._id))) throw new HttpError(409, 'Your submission is already being processed. Wait a moment, then refresh this page.');
  try {
    // Recheck ownership and stage just before writing. This also makes a retry after a lost response safe.
    const fresh = await getCard(env, propertyBoardId(env), property._id);
    if (!accessible(fresh) || !linkedContactIds(fresh).includes(contactId)) throw unavailableError();
    if (fresh.stage !== 'Info Received') {
      if ((await getDraft(env, property._id))?.revision !== saved?.revision) throw new HttpError(409, conflict);
      await saveCard(env, propertyBoardId(env), submissionChanges({ raw: fresh, engagement, answers, files,
        followUps: plan.followUps, contactId, now }));
    }
  } catch (error) {
    await failSubmission(env, property._id).catch(() => {});
    if (error instanceof HttpError) throw error;
    console.error('portal error', 'SubmitFailed', error?.status ?? '', error?.label ?? '');
    throw new HttpError(502, 'Your answers could not be saved. Nothing was lost. Please try again.');
  }
  await finishSubmission(env, property._id, now, plan.followUps);
  // Retain the submitted answers for a staff-requested return to Collecting Info.
}
