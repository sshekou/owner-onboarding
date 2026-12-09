import { profiles, publicProfile } from '../_lib/profile.js';
import { handle } from '../_lib/http.js';
import { withSession } from '../_lib/session.js';
export const onRequest = handle('GET', context => withSession(context, async ({ session }) => ({ profiles: (await profiles(context.env, session)).map(c => publicProfile(c, session.email)) })));
