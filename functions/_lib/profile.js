import { contactsByEmail, saveContact } from './aptly.js';
import { contactName, contactPhone } from './mapping.js';
import { HttpError } from './http.js';

export async function profiles(env, session) {
  return (await contactsByEmail(env, session.email)).filter(c => session.contactIds.includes(c._id));
}
export const publicProfile = (c, email) => ({ id: c._id, name: contactName(c), firstname: c.firstname || '', lastname: c.lastname || '', phone: contactPhone(c), email });
export async function updateProfile(env, session, input) {
  const contact = (await profiles(env, session)).find(c => c._id === input.id);
  if (!contact) throw new HttpError(403, 'That profile is unavailable.');
  const clean = (key, max) => {
    if (typeof input[key] !== 'string' || input[key].trim().length > max) throw new HttpError(400, 'Check your profile details and try again.');
    return input[key].trim();
  };
  const firstname = clean('firstname', 100), lastname = clean('lastname', 100), phone = clean('phone', 40);
  if (!firstname || !lastname) throw new HttpError(400, 'Enter your first and last name.');
  if (phone && (!/^[+\d().\s#x-]+$/i.test(phone) || phone.replace(/\D/g, '').length < 7)) throw new HttpError(400, 'Enter a valid phone number.');
  const phones = [].concat(contact.phone || []);
  // Preserve additional numbers and existing primary-number metadata.
  const nextPhones = phone ? [{ ...phones[0], number: phone }, ...phones.slice(1)] : phones.slice(1);
  const patch = { _id: contact._id, firstname, lastname, phone: nextPhones };
  await saveContact(env, patch);
  return publicProfile({ ...contact, ...patch, fullName: firstname + ' ' + lastname, fullname: firstname + ' ' + lastname }, session.email);
}
