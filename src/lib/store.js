// The site uses the shared Supabase database when a key is set in .env, and the demo otherwise.
import * as demo from './demoStore'
import * as live from './liveStore'

export const isDemo = !import.meta.env.VITE_SUPABASE_KEY
export const { listPublic, getPublic, submit, getByToken, resubmit, listAll, decide, edit, hide, remove, proofUrl, adminAccess, signIn, signOut, listPhotos, addPhoto, removePhoto } = isDemo ? demo : live
export const { resetDemo } = demo
if (!isDemo) live.keepFresh()
