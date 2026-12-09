import { groups, steps, visibleGroups } from '../../schema.mjs';
import { addressFrom, personIds } from './mapping.js';

export const peakBoard = 'kxntc7pGLhv43drMA';
export const fields = {
  primary: 'aJBKuZHMCqbmeun3k', owners: 'zwN5F2ZjR2Hwy5Jzn', coOwners: 'ogtuZgtwBJXigE7cD',
  mailing: 'Pg4FqLEo5P565QojA', relationship: 'Gazoz9o6fWrgs7LSA',
  complete: 'uuXX6ah26su2dtfGD', completedForm: 'CjYE4rhCL9XdHihKJ', mirrorAddress: 'qyCNsZo6k4Tby9pRc',
};
export const ownerFields = [fields.primary, fields.owners, fields.coOwners];
export const activeStages = ['New Asset', 'Collecting Info', 'Info Received'];
export const linkedContactIds = card => [...new Set(ownerFields.flatMap(key => personIds(card?.[key])))];
export const accessible = card => Boolean(card && !card.archived && activeStages.includes(card.stage));

export function normalizeAddress(value = {}) {
  return {
    street: value.street || value.address || [value.streetNumber, value.streetName].filter(Boolean).join(' '),
    unit: value.unit || '', city: value.city || '', state: value.stateCode || value.state || '',
    zip: value.zip || value.postalCode || '',
  };
}

// Keep the wizard's internal shape while using Peak's single combined board.
export function normalizeCase(card, contact = {}) {
  const primary = [].concat(card[fields.primary] || [])[0];
  const owner = {
    _id: card._id, ownerLegalName: primary?.name || primary?.fullName || contact.fullName ||
      [contact.firstname, contact.lastname].filter(Boolean).join(' ') || 'Owner details to confirm',
    ownerMailingAddress: normalizeAddress(card[fields.mailing]),
    stage: card.stage === 'Info Received' ? 'Ready for review' : 'Awaiting owner information',
  };
  const property = {
    _id: card._id, propertyAddress: normalizeAddress(card.address || card[fields.mirrorAddress]),
    stage: card.stage === 'Info Received' ? 'Ready for review' : 'Awaiting property information',
    propertyBedrooms: card.iuMvvA5sC5CgTceEf ?? card.bedCount,
    propertyFullBathrooms: card.jrh6e9gjNznR7ggBb ?? card.bathCount,
    propertySquareFootage: card.bKw6qgYdes57jpTRQ,
  };
  return { raw: card, owner, property };
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const labels = Object.fromEntries(groups.flat(1).flatMap(group => group.fields.map(field => [field.key, field.label])));

export function submissionChanges({ raw, engagement, answers, files, followUps, contactId, now }) {
  const sections = steps.map((step, index) => {
    const rows = visibleGroups(index, engagement, answers).flatMap(group => group.fields)
      .filter(field => field.type !== 'file' && answers[field.key])
      .map(field => `<li><strong>${escapeHtml(field.label)}:</strong> ${escapeHtml(answers[field.key])}</li>`);
    return rows.length ? `<h3>${escapeHtml(step.label)}</h3><ul>${rows.join('')}</ul>` : '';
  });
  const attachments = Object.entries(files).flatMap(([key, list]) => list.map(file =>
    `<li>${escapeHtml(labels[key] || key)}: ${escapeHtml(file.name)} (file ${escapeHtml(file.id)})</li>`));
  const report = `<h2>Owner portal submission</h2><p>Received ${escapeHtml(now)} from ${escapeHtml(engagement.owner.contact.email)}</p>` +
    sections.join('') + (attachments.length ? `<h3>Attached documents</h3><ul>${attachments.join('')}</ul>` : '') +
    (followUps.length ? `<h3>Staff follow-up</h3><ul>${followUps.map(item => `<li>${escapeHtml(item.reason)}${item.proposed ? ': ' + escapeHtml(item.proposed) : ''}</li>`).join('')}</ul>` : '');
  const address = addressFrom(answers, 'property');
  const mailing = addressFrom(answers, 'mailing');
  // Never overwrite mirrored unit data, the linked owners, or existing staff notes.
  return {
    _id: raw._id,
    description: (raw.description || '') + '<hr>' + report,
    ...(address ? { address } : {}),
    ...(mailing && personIds(raw[fields.primary]).includes(contactId) ? { [fields.mailing]: mailing } : {}),
    [fields.complete]: 'Yes', stage: 'Info Received',
  };
}
