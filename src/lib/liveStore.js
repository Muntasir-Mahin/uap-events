// Everything the site does with Supabase. The real access rules live in supabase/setup.sql.
import { createClient } from '@supabase/supabase-js'
import { changed, refresh } from './changes'
import { addDays, campusNow, sessionsOf } from './events'
import { shrinkImage } from './images'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env
const db = key ? createClient(url, key) : null

// Turn a Supabase reply into data, or into an error people can act on.
function result({ data, error }) {
  if (!error) return data
  if (error.code === 'P0001') throw new Error(error.message) // written by us in setup.sql
  console.error(error)
  if (error.code === 'PGRST202') throw new Error('The database needs its latest update first. Run update-2.sql in Supabase.')
  if (error.code === '23514' || error.code === '23502') throw new Error('Some details are missing or wrong.')
  throw new Error('The site could not reach the event list. Check your connection and try again.')
}

const FORM = ['title', 'dept', 'organiser', 'about', 'speaker', 'audience', 'contactName', 'contactEmail', 'faculty']
function details(form) {
  const sessions = sessionsOf(form).map(({ label, venue, date, start, end }) => ({ label: label ?? '', venue, date, start, end }))
  // A single session is also sent the old way, so the form works before update-1.sql has been run.
  return { ...Object.fromEntries(FORM.map((k) => [k, form[k]])), sessions, ...(sessions.length === 1 && sessions[0]) }
}

// A file already in storage looks enough like a picked file for the form and its checks.
const stored = (path, extra) => ({ name: path.split('/')[1], type: path.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg', size: 0, path, ...extra })

function toEvent(row) {
  const e = {
    id: row.id, status: row.status, title: row.title, dept: row.dept, organiser: row.organiser, venue: row.venue,
    date: row.date, start: row.start_time.slice(0, 5), end: row.end_time.slice(0, 5),
    sessions: row.sessions, about: row.about, speaker: row.speaker, audience: row.audience, note: row.note, hidden: !!row.hidden_at,
    poster: stored(row.poster_path, { url: db.storage.from('posters').getPublicUrl(row.poster_path).data.publicUrl }),
  }
  const q = row.event_requests ?? (row.token ? row : null)
  if (q) Object.assign(e, { contactName: q.contact_name, contactEmail: q.contact_email, faculty: q.faculty, proof: stored(q.proof_path), submittedAt: q.submitted_at })
  return e
}

const isNew = (file) => file instanceof Blob
async function sendFiles({ poster, proof }) {
  if (!isNew(poster) && !isNew(proof)) return null
  const pass = result(await db.rpc('start_upload'))
  const send = async (bucket, name, file, options) => {
    const body = file.type === 'application/pdf' ? file : await shrinkImage(file, options)
    const path = `${pass}/${name}.${body.type === 'application/pdf' ? 'pdf' : 'jpg'}`
    const { error } = await db.storage.from(bucket).upload(path, body, { contentType: body.type, cacheControl: '31536000' })
    if (error) { console.error(error); throw new Error(`The ${name} could not be sent. Check your connection and try again.`) }
  }
  await Promise.all([
    isNew(poster) && send('posters', 'poster', poster, { side: 1400, limit: 400_000 }),
    isNew(proof) && send('proofs', 'proof', proof, { side: 2000, limit: 1_000_000 }),
  ])
  return pass
}

// Students
// The date column holds the first session, and the last one can be up to 60 days later.
export const listPublic = async () => result(await db.from('events').select('*').in('status', ['approved', 'cancelled']).gte('date', addDays(campusNow().date, -60)).order('date')).map(toEvent).filter((e) => !e.hidden)
export async function getPublic(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const row = result(await db.from('events').select('*').eq('id', id).in('status', ['approved', 'cancelled']).maybeSingle())
  return row && !row.hidden_at ? toEvent(row) : null // admins are allowed to read hidden events, so check here too
}

// Organisers
export async function submit(form) {
  const pass = await sendFiles(form)
  return result(await db.rpc('submit_event', { pass, details: details(form) }))
}
export async function getByToken(link) {
  if (!/^[0-9a-f-]{36}$/i.test(link)) return null
  const row = result(await db.rpc('get_request', { link }))
  return row && toEvent(row)
}
export async function resubmit(link, form) {
  const pass = await sendFiles(form)
  result(await db.rpc('resubmit_event', { link, details: details(form), pass }))
  changed()
}

// Admins
export async function adminAccess() {
  const { data } = await db.auth.getSession()
  if (!data.session) return 'out'
  return result(await db.rpc('am_i_admin')) ? 'in' : 'denied'
}
export async function signIn(email, password) {
  const { error } = await db.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.code === 'invalid_credentials' ? 'The email or password is wrong.' : 'You could not be signed in. Wait a minute and try again.')
  changed()
}
export async function signOut() {
  const { error } = await db.auth.signOut()
  if (error) throw new Error('You are still signed in. Check your connection and try again.')
  changed()
}
export const listAll = async () => result(await db.from('events').select('*, event_requests(*)').order('date', { ascending: false }).limit(500)).map(toEvent)
export async function decide(event, decision, reason = '') { result(await db.rpc('decide_event', { event, decision, reason })); changed() }
export async function edit(event, form) {
  const pass = await sendFiles(form)
  result(await db.rpc('edit_event', { event, details: details(form), pass }))
  changed()
}

// Photos in the film strip
const gallery = () => db.storage.from('gallery')
export async function listPhotos() {
  const { data, error } = await db.from('photos').select('id, path, caption').order('created_at', { ascending: false }).limit(24)
  if (error?.code === 'PGRST205') return [] // update-1.sql has not been run yet
  return result({ data, error }).map((p) => ({ ...p, url: gallery().getPublicUrl(p.path).data.publicUrl }))
}
export async function addPhoto(file, caption) {
  const path = `${crypto.randomUUID()}.jpg`
  const { error } = await gallery().upload(path, await shrinkImage(file, { side: 1200, limit: 300_000 }), { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) { console.error(error); throw new Error('The photo could not be sent. Check your connection and try again.') }
  try { result(await db.from('photos').insert({ path, caption })) } catch (err) { await gallery().remove([path]); throw err }
  changed()
}
export async function removePhoto({ id, path }) {
  result(await db.from('photos').delete().eq('id', id))
  const { error } = await gallery().remove([path])
  changed()
  if (error) { console.error(error); throw new Error('The photo is off the site, but its file could not be deleted.') }
}

// Only for events that are over.
export async function hide(event, on) { result(await db.rpc('hide_event', { event, hide: on })); changed() }
export async function remove(event) {
  const files = result(await db.rpc('delete_event', { event }))
  changed()
  const answers = await Promise.all(['posters', 'proofs'].map((bucket) => {
    const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path)
    return paths.length ? db.storage.from(bucket).remove(paths) : {}
  }))
  if (answers.some((a) => a.error)) { console.error(answers); throw new Error('The event is deleted, but some of its files are still in Supabase Storage.') }
}

// A link to a private file that stops working after ten minutes.
export async function proofUrl(file) {
  const { data, error } = await db.storage.from('proofs').createSignedUrl(file.path, 600)
  if (error) throw error
  return data.signedUrl
}

// Look for new events every minute while the page is visible, and when someone comes back to it.
export function keepFresh() {
  setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh())
}
