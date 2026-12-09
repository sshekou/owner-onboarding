import { getCard, listCards, propertyBoardId, saveCard } from './aptly.js';
import { claimOwnerIntake, ownerIntakeRecord, recordOwnerIntake } from './db.js';
import { HttpError, unavailableError } from './http.js';
import { accessible, fields, linkedContactIds, ownerFields } from './peak-board.js';

const title = 'Owner onboarding started in portal';
const marker = 'Started in the Peak Properties owner portal.';
const caseView = card => accessible(card) ? { status: 'case', caseId: card._id } : { status: 'staff-link' };

async function linkedCards(env, contactId) {
  const cards = new Map();
  for (const fieldUuid of ownerFields) {
    for (const card of await listCards(env, propertyBoardId(env), [{ fieldUuid, operator: 'equal', value: { _id: contactId } }])) {
      if (linkedContactIds(card).includes(contactId)) cards.set(card._id, card);
    }
  }
  return [...cards.values()];
}

export async function ownerIntakeState(env, session) {
  if (session.contactIds.length !== 1) return { status: 'staff-link' };
  const contactId = session.contactIds[0];
  const record = await ownerIntakeRecord(env, propertyBoardId(env), contactId);
  if (record?.card_id) {
    const card = await getCard(env, propertyBoardId(env), record.card_id);
    if (!linkedContactIds(card).includes(contactId)) throw unavailableError();
    return caseView(card);
  }
  const linked = await linkedCards(env, contactId);
  const recovered = linked.filter(card => card.name === title && card.description === marker && card[fields.relationship] === 'New Owner');
  if (record && recovered.length === 1) {
    await recordOwnerIntake(env, propertyBoardId(env), contactId, recovered[0]._id);
    return caseView(recovered[0]);
  }
  if (linked.length) return { status: 'staff-link' };
  return { status: 'available' };
}

export async function startOwnerIntake(env, session) {
  const state = await ownerIntakeState(env, session);
  if (state.status === 'case') return state;
  if (state.status !== 'available') throw unavailableError();
  const contactId = session.contactIds[0];
  const board = propertyBoardId(env);
  if (!(await claimOwnerIntake(env, board, contactId))) {
    const current = await ownerIntakeState(env, session);
    if (current.status === 'case') return current;
    throw new HttpError(409, 'Your onboarding is being started. Please try again shortly.');
  }
  if ((await linkedCards(env, contactId)).length) throw new HttpError(409, 'Your onboarding changed. Please refresh.');
  const card = await saveCard(env, board, {
    name: title, description: marker, stage: 'Collecting Info',
    [fields.primary]: { _id: contactId }, [fields.relationship]: 'New Owner',
    [fields.complete]: 'No', gENRnZ82EYNMeizRP: true,
  });
  if (!card?._id) throw new HttpError(503, 'Your onboarding is being checked. Please try again shortly.');
  await recordOwnerIntake(env, board, contactId, card._id);
  return { status: 'case', caseId: card._id };
}

export async function updateOwnerIntake() { throw unavailableError(); }
