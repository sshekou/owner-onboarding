import { apiToken, AptlyError, contactsByEmail, saveContact, startEmailVerification } from './aptly.js';
import { randomId, sha256 } from './crypto.js';
import { allow, createChallenge, fillChallenge, replaceChallenge, resendableChallenge } from './db.js';
import { HttpError, clientAddress, json, readJson, tooMany } from './http.js';
import { checkTurnstile } from './turnstile.js';

const minutes = count => count * 60_000;
const resendDelay = 60_000;
const requestLifetime = minutes(15);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function matchingContactIds(contacts, email) {
  return Array.isArray(contacts) ? [...new Set(contacts.filter(contact => {
    const addresses = [].concat(contact?.email ?? []);
    return typeof contact?._id === 'string' &&
      addresses.some(address => typeof address === 'string' && address.trim().toLowerCase() === email);
  }).map(({ _id }) => _id))] : [];
}

function ownerDetails(input) {
  const firstname = typeof input.firstname === 'string' ? input.firstname.trim() : '';
  const lastname = typeof input.lastname === 'string' ? input.lastname.trim() : '';
  if (!firstname || !lastname || firstname.length > 100 || lastname.length > 100 ||
      /[\u0000-\u001f\u007f]/.test(firstname + lastname)) {
    throw new HttpError(422, 'Enter your first and last name.');
  }
  return { firstname, lastname };
}

/** Sends or initiates registration before returning an identical response for every syntactically valid address. */
export async function deliver(env, challenge, email, registration) {
  try {
    let ids = matchingContactIds(await contactsByEmail(env, email), email);
    if (!ids.length) {
      await saveContact(env, { ...registration, email, contactType: 'Owner' });
      ids = matchingContactIds(await contactsByEmail(env, email), email);
    }
    if (!ids.length) throw new AptlyError(502, 'contact creation could not be verified');

    const sent = await startEmailVerification(env, email, {
      emailSubject: 'Your Peak Properties owner portal code',
      ...(env.PORTAL_REPLY_TO ? { replyTo: env.PORTAL_REPLY_TO } : {}),
    });
    const requestId = sent?.requestId ?? sent?.data?.requestId;
    if (!requestId) throw new AptlyError(502, 'missing verification request ID');
    await fillChallenge(env, challenge, requestId, ids);
  } catch (error) {
    console.error('portal error', registration ? 'OwnerRegistrationFailed' : 'SendCodeFailed',
      error instanceof AptlyError ? error.status : error?.name, error?.label ?? '');
    throw new HttpError(502, 'We could not request a verification email. Please try again shortly.');
  }
}

async function checkSendLimits(env, addressHash, emailHash) {
  if (!(await allow(env, 'start-ip:' + addressHash, 10, requestLifetime)) ||
      !(await allow(env, 'start-email:' + emailHash, 3, requestLifetime))) throw tooMany(900);
}

export async function startContactAuth({ request, env }, register = false) {
  apiToken(env);
  const body = await readJson(request, 4000);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !emailPattern.test(email)) throw new HttpError(422, 'Enter a valid email address.');
  const registration = register ? ownerDetails(body) : null;
  const address = clientAddress(request);
  await checkTurnstile(env, body.turnstileToken, address);

  const emailHash = await sha256(email);
  const addressHash = await sha256(address);
  await checkSendLimits(env, addressHash, emailHash);
  // Either entry point can create a contact. Apply the same limits to both.
  if (!(await allow(env, 'register-ip:' + addressHash, 3, minutes(15))) ||
      !(await allow(env, 'register-email:' + emailHash, 1, minutes(15)))) throw tooMany(900);


  const challenge = randomId();
  await createChallenge(env, challenge, email, Date.now() + minutes(10));
  await deliver(env, challenge, email, registration);
  return json({ challenge });
}

/** A resend carries forward the existing challenge’s address and security check. */
export async function resendContactAuth({ request, env }) {
  apiToken(env);
  const { challenge: previousId } = await readJson(request, 4000);
  const restart = new HttpError(403, 'Start a new verification to receive another code.');
  if (typeof previousId !== 'string' || !/^[A-Za-z0-9_-]{24}$/.test(previousId)) throw restart;

  const now = Date.now();
  const since = now - requestLifetime;
  const previous = await resendableChallenge(env, previousId, since);
  if (!previous) throw restart;
  const wait = Math.ceil((previous.created + resendDelay - now) / 1000);
  if (wait > 0) throw tooMany(wait);

  const emailHash = await sha256(previous.email);
  if (!(await allow(env, 'start-gap:' + emailHash, 1, resendDelay))) throw tooMany(60);
  await checkSendLimits(env, await sha256(clientAddress(request)), emailHash);

  const challenge = randomId();
  if (!(await replaceChallenge(env, previousId, challenge, now, now + minutes(10), since))) throw restart;
  await deliver(env, challenge, previous.email, null);
  return json({ challenge });
}
