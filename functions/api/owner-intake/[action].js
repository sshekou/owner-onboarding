import { HttpError, handle, readJson } from '../../_lib/http.js';
import { startOwnerIntake, updateOwnerIntake, uploadOwnerEntityDocument } from '../../_lib/owner-intake.js';
import { withSession } from '../../_lib/session.js';

export const onRequest = handle('POST', context => withSession(context, async ({ session }) => {
  const { env, request, params: { action } } = context;
  if(action === 'upload') return {intake:await uploadOwnerEntityDocument(env,session,request)};
  if (!['start', 'draft', 'submit'].includes(action)) throw new HttpError(404, 'This action is unavailable.');
  const input = await readJson(request, 10_000);
  const intake = action === 'start' ? await startOwnerIntake(env, session)
    : await updateOwnerIntake(env, session, input, action === 'submit');
  return { intake };
}));
