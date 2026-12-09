import { ownerPortfolios } from '../../_lib/portfolios.js';
import { handle } from '../../_lib/http.js';
import { withSession } from '../../_lib/session.js';
export const onRequest = handle('GET', context => withSession(context, async ({ session }) => ({ portfolios: await ownerPortfolios(context.env, session.contactIds) })));
