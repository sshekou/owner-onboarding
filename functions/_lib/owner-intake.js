import { AptlyError, getCard, listCards, ownerBoardId, saveCard, contactsByEmail, saveContact, uploadCardFile } from './aptly.js';
import {
  claimOwnerIntake, claimSubmission, deleteDraft, failSubmission, finishSubmission,
  getDraft, ownerIntakeRecord, draftFiles, addDraftFile, allow, recordOwnerIntake, reopenSubmission, saveDraft,
} from './db.js';
import { checkUpload, maxFileBytes, readBody } from './files.js';
import { HttpError, unavailableError } from './http.js';
import { addressAnswers, addressFrom, personIds, stages, contactName, contactPhone, contactChanges } from './mapping.js';

const awaiting = 'Awaiting owner information';
const corrections = 'Corrections needed';
const portalTitle = 'Owner onboarding started in portal';
const contactRule = contactId => ({ fieldUuid: 'ownerPrimaryContact', operator: 'equal', value: { _id: contactId } });
const isLinked = (card, contactId) => card && !card.archived && personIds(card.ownerPrimaryContact).includes(contactId);

async function linkedOwners(env, boardId, contactId) {
  return (await listCards(env, boardId, [contactRule(contactId)])).filter(card => isLinked(card, contactId));
}

async function cardForRecord(env, boardId, contactId, record) {
  if (!record) return null;
  if (record.card_id) {
    try {
      const card = await getCard(env, boardId, record.card_id);
      return isLinked(card, contactId) ? card : null;
    } catch (error) {
      if (error instanceof AptlyError && [403, 404].includes(error.status)) return null;
      throw error;
    }
  }
  const matches = (await linkedOwners(env, boardId, contactId)).filter(card => card.name === portalTitle && card.ownerRelationship === 'Needs review');
  if (matches.length === 1) {
    // The first call may have created the card before an interrupted response or store write.
    await recordOwnerIntake(env, boardId, contactId, matches[0]._id);
    return matches[0];
  }
  return null;
}

function draftKey(boardId, cardId) {
  return 'owner-intake:' + boardId + ':' + cardId;
}

async function view(env, boardId, card, email) {
  const editable = stages.ownerOpen.includes(card.stage);
  const contact = (await contactsByEmail(env, email)).find(c => personIds(card.ownerPrimaryContact).includes(c._id));
  if (!contact) throw unavailableError();
  const saved = editable ? await getDraft(env, draftKey(boardId, card._id)) : null;
  return {
    status: editable ? 'open' : 'submitted',
    stage: card.stage,
    email,
    contactId: contact._id,
    entityFiles: [...[].concat(card.ownerEntityDocuments ?? []).map(f=>({id:f.fileId,name:f.name})), ...Object.values(await draftFiles(env,draftKey(boardId,card._id))).flat()],
    review: { agreement: card.msaSignStatus || 'Not sent', w9: card.w9ReviewStatus || 'Not received', ach: card.achAuthorizationStatus || 'Not requested', paymentSetup: card.ownerPaymentSetupStatus || 'Not started' },
    confirmedName: Boolean(card.entityConfirmedAt || card.msaSignStatus === 'Fully signed'),
    corrections: card.stage === corrections ? card.ownerIntakeCorrections || '' : '',
    draft: editable ? (saved ?? {
      revision: 0, savedAt: null,
      answers: { legalName: card.ownerLegalName || '', coOwnerName:card.ownerCoOwnerName||'', mailingCountry:card.ownerMailingCountry||'United States', ...addressAnswers(card.ownerMailingAddress, 'mailing'), contactName: contactName(contact), contactPhone: contactPhone(contact), paymentMethod: card.ownerPaymentMethod || 'To confirm' },
    }) : null,
  };
}

export async function ownerIntakeState(env, session) {
  if (session.contactIds.length !== 1) return { status: 'staff-link' };
  const contactId = session.contactIds[0];
  const boardId = ownerBoardId(env);
  const record = await ownerIntakeRecord(env, boardId, contactId);
  const card = await cardForRecord(env, boardId, contactId, record);
  if (card) return view(env, boardId, card, session.email);
  if (record?.card_id) return { status: 'staff-link' };
  const linked = await linkedOwners(env, boardId, contactId);
  if (linked.length === 1) {
    await claimOwnerIntake(env, boardId, contactId);
    await recordOwnerIntake(env, boardId, contactId, linked[0]._id);
    return view(env, boardId, linked[0], session.email);
  }
  if (linked.length) return { status: 'staff-link' };
  return { status: 'available' };
}

export async function startOwnerIntake(env, session) {
  const state = await ownerIntakeState(env, session);
  if (state.status === 'open' || state.status === 'submitted') return state;
  if (state.status !== 'available') throw unavailableError();
  const contactId = session.contactIds[0];
  const boardId = ownerBoardId(env);
  if (!(await claimOwnerIntake(env, boardId, contactId))) {
    const refreshed = await ownerIntakeState(env, session);
    if (refreshed.status === 'open' || refreshed.status === 'submitted') return refreshed;
    throw new HttpError(409, 'Your onboarding is being started. Wait a moment and try again.');
  }
  // Check again after claiming in case Peak Properties has linked a card since the first check.
  if ((await linkedOwners(env, boardId, contactId)).length) throw unavailableError();
  const created = await saveCard(env, boardId, {
    name: portalTitle, ownerPrimaryContact: { _id: contactId }, ownerRelationship: 'Needs review', stage: awaiting,
    ownerPaymentMethod: 'To confirm', achAuthorizationStatus: 'Not requested', ownerPaymentSetupStatus: 'Not started',
  });
  const cardId = created?._id;
  if (!cardId) throw new HttpError(503, 'The onboarding card is being checked. Try again shortly.');
  await recordOwnerIntake(env, boardId, contactId, cardId);
  const card = await cardForRecord(env, boardId, contactId, { card_id: cardId });
  if (!card) throw unavailableError();
  return view(env, boardId, card, session.email);
}

function intakeAnswers(input, card) {
  const clean = (key, max) => typeof input?.[key] === 'string' ? input[key].trim().slice(0, max) : '';
  return {
    legalName: card.entityConfirmedAt || card.msaSignStatus === 'Fully signed' ? card.ownerLegalName || '' : clean('legalName', 200),
    coOwnerName:clean('coOwnerName',200), mailingCountry:clean('mailingCountry',100),
    contactName: clean('contactName', 200), contactPhone: clean('contactPhone', 40),
    paymentMethod: ['To confirm', 'ACH', 'Check', 'Other'].includes(input?.paymentMethod) ? input.paymentMethod : '',
    mailingStreet: clean('mailingStreet', 200), mailingUnit: clean('mailingUnit', 80), mailingCity: clean('mailingCity', 100),
    mailingState: clean('mailingState', 100), mailingZip: clean('mailingZip', 30),
  };
}

export async function updateOwnerIntake(env, session, input, submitting) {
  if (session.contactIds.length !== 1) throw unavailableError();
  const contactId = session.contactIds[0];
  const boardId = ownerBoardId(env);
  const record = await ownerIntakeRecord(env, boardId, contactId);
  const card = await cardForRecord(env, boardId, contactId, record);
  if (!card) throw unavailableError();
  if (submitting && card.stage === stages.review) return view(env, boardId, card, session.email);
  if (!stages.ownerOpen.includes(card.stage)) throw new HttpError(409, 'Peak Properties is reviewing this onboarding.');
  const key = draftKey(boardId, card._id);
  const draft = await getDraft(env, key);
  const revision = draft?.revision ?? 0;
  const conflict = new HttpError(409, 'A newer draft is already saved. Reload before making changes.');
  if (input.revision !== revision) throw conflict;
  const answers = intakeAnswers(input.answers, card);
  if (!submitting) {
    if (card.stage === corrections) await reopenSubmission(env, key);
    if (!(await saveDraft(env, key, revision, { step: 0, furthestStep: 0, answers }, { blockDuringSubmission: true }))) throw conflict;
    return view(env, boardId, card, session.email);
  }
  const errors = {};
  if (!answers.contactName) errors.contactName = 'Enter your full name.';
  if (answers.contactPhone && (!/^[+\d().\s#x-]+$/i.test(answers.contactPhone) || answers.contactPhone.replace(/\D/g, '').length < 7)) errors.contactPhone = 'Enter a valid phone number.';
  if (!answers.paymentMethod) errors.paymentMethod = 'Choose a payment preference.';
  if (!answers.legalName) errors.legalName = 'Enter the legal owner or entity name.';
  const mailing = addressFrom(answers, 'mailing');
  if (mailing && ['street', 'city', 'state', 'zip'].some(part => !mailing[part])) {
    errors.mailingStreet = 'Complete the street address, city, state and postal code, or leave the mailing address blank.';
  }
  if (Object.keys(errors).length) throw new HttpError(422, 'Review the highlighted fields.', { errors });
  if (card.stage === corrections) await reopenSubmission(env, key);
  if (!(await claimSubmission(env, key))) throw new HttpError(409, 'Your submission is being saved. Try again shortly.');
  const now = new Date().toISOString();
  let saved;
  try {
    const latest = await cardForRecord(env, boardId, contactId, { card_id: card._id });
    if (!latest || latest.stage !== card.stage) throw new HttpError(409, 'This onboarding changed. Reload before submitting.');
    if ((await getDraft(env, key))?.revision !== draft?.revision) throw conflict;
    const contact = (await contactsByEmail(env, session.email)).find(c => c._id === contactId);
    if (!contact) throw unavailableError();
    const changes = contactChanges({ engagement: { owner: { contact: { name: contactName(contact), phone: contactPhone(contact) } } }, answers, contact });
    if (changes) await saveContact(env, { _id: contactId, ...changes });
    saved = await saveCard(env, boardId, {
      _id: card._id,
      ...(!latest.entityConfirmedAt && latest.msaSignStatus !== 'Fully signed' ? { ownerLegalName: answers.legalName } : {}),
      ...(mailing || latest.ownerMailingAddress ? { ownerMailingAddress: mailing } : {}),
      ownerCoOwnerName: answers.coOwnerName || null, ownerMailingCountry: answers.mailingCountry || null,
      ownerEntityDocuments: [...new Set([...[].concat(latest.ownerEntityDocuments ?? []).map(f=>f.fileId).filter(Boolean), ...((await draftFiles(env,key)).ownerEntityDocuments ?? []).map(f=>f.id)])],
      ownerPaymentMethod: answers.paymentMethod,
      ownerIntakeSubmittedAt: now,
      ...(card.stage === corrections ? { ownerIntakeResolvedAt: now } : {}),
      stage: stages.review,
    });
  } catch (error) {
    await failSubmission(env, key);
    throw error;
  }
  await finishSubmission(env, key, now, []);
  await deleteDraft(env, key);
  return view(env, boardId, { ...card, ...saved, stage: stages.review }, session.email);
}

export async function uploadOwnerEntityDocument(env,session,request) {
  if(session.contactIds.length!==1) throw unavailableError();
  const board=ownerBoardId(env),contactId=session.contactIds[0];
  const record=await ownerIntakeRecord(env,board,contactId);
  const card=await cardForRecord(env,board,contactId,record);
  if(!card || !stages.ownerOpen.includes(card.stage)) throw unavailableError();
  const key=draftKey(board,card._id);
  const existing=(await draftFiles(env,key)).ownerEntityDocuments ?? [];
  if(existing.length + [].concat(card.ownerEntityDocuments ?? []).length >= 5) throw new HttpError(409,'You can attach up to 5 entity documents.');
  if(!(await allow(env,'owner-upload:'+card._id,20,3600000))) throw new HttpError(429,'Too many uploads. Try again later.');
  const body=await readBody(request,maxFileBytes+200000);
  let form;try{form=await new Response(body,{headers:{'Content-Type':request.headers.get('Content-Type')||''}}).formData();}catch{throw new HttpError(400,'Choose a document.');}
  const upload=await checkUpload(form.get('file'));
  const stored=await uploadCardFile(env,board,card._id,upload);
  const id=stored?.fileId ?? stored?.data?.fileId;
  if(!id) throw new HttpError(502,'The document could not be attached. Try again.');
  if(!(await addDraftFile(env,key,'ownerEntityDocuments',{id,name:upload.name,size:upload.bytes.length},{multiple:true,limit:5}))) throw new HttpError(409,'You can attach up to 5 documents.');
  return view(env,board,card,session.email);
}
