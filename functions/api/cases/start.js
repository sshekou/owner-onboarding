import {startProperty,caseState} from '../../_lib/cases.js';
import {handle,readJson} from '../../_lib/http.js';
import {withSession} from '../../_lib/session.js';
export const onRequest=handle('POST',context=>withSession(context,async({session})=>caseState(context.env,await startProperty(context.env,session,await readJson(context.request)))));
