import { listCards } from './aptly.js';
import { personIds } from './mapping.js';

// Only explicit ownership grants portfolio access, never relatedContacts.
export async function ownerPortfolios(env, contactIds) {
  const found = new Map();
  for (const contactId of contactIds) {
    for (const card of await listCards(env, 'portfolio', [{ fieldUuid: 'owners', operator: 'equal', value: { _id: contactId } }])) {
      if (card.archived || !personIds(card.owners).includes(contactId)) continue;
      found.set(card._id, { id: card._id, name: card.name || 'Owner portfolio', contactIds: personIds(card.owners).filter(id => contactIds.includes(id)) });
    }
  }
  return [...found.values()];
}
