import { listCards } from './aptly.js';
import { personIds } from './mapping.js';
import { normalizeAddress } from './peak-board.js';
export async function managedProperties(env, contactIds) {
  const found = new Map();
  for (const id of contactIds) {
    const units = await listCards(env, 'unit', [{ fieldUuid: 'owners', operator: 'equal', value: { _id: id } }]);
    for (const unit of units) {
      // Recheck every result; an upstream filter alone never grants owner access.
      if (unit.archived || unit.active === false || !personIds(unit.owners).includes(id)) continue;
      const a = normalizeAddress(unit.address);
      found.set(unit._id, { id: unit._id, address: [a.street, unit.address?.address2 || a.unit, a.city, a.state, a.zip].filter(Boolean).join(', ') || unit.name || 'Property', status: unit.stage || unit.status || 'Managed', beds: unit.beds ?? null, baths: unit.baths ?? null });
    }
  }
  return [...found.values()].sort((a, b) => a.address.localeCompare(b.address));
}
