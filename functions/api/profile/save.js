import { updateProfile } from '../../_lib/profile.js';
import { handle, readJson } from '../../_lib/http.js';
import { withSession } from '../../_lib/session.js';
export const onRequest = handle('POST', context => withSession(context, async ({ session }) => ({ profile: await updateProfile(context.env, session, await readJson(context.request, 2000)) })));
