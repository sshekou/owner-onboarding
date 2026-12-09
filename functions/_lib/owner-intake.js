import { unavailableError } from './http.js';

// Peak staff create and link the combined onboarding card in Aptly. Public registration
// verifies the contact only; it must not create duplicate cards or trigger welcome automations.
export async function ownerIntakeState() { return { status: 'staff-link' }; }
export async function startOwnerIntake() { throw unavailableError(); }
export async function updateOwnerIntake() { throw unavailableError(); }
