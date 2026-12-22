// Demo storage: everything lives in this browser (IndexedDB). Used until a Supabase key is set.
import { allOver, campusNow, canMove, needsReason, sessionsOf, toPublic, validate } from './events'
import { changed } from './changes'
import { makeSamples } from './samples'

const done = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error) })
let ready
function open() {
  return (ready ??= (async () => {
    const req = indexedDB.open('uap-events', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('events', { keyPath: 'id' })
    const db = await done(req)
    await seed(db)
    return db
  })().catch((e) => { ready = null; throw e }))
}
const table = (db, mode) => db.transaction('events', mode).objectStore('events')

// Save, and wait until the browser has really written it.
function write(db, fn) {
  return new Promise((ok, no) => {
    const tx = db.transaction('events', 'readwrite')
    tx.oncomplete = ok
    tx.onabort = tx.onerror = () => no(tx.error)
    fn(tx.objectStore('events'))
  })
}

async function sampleProof() {
  const c = document.createElement('canvas')
  c.width = 600; c.height = 780
  const g = c.getContext('2d')
  g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 780)
  g.fillStyle = '#0E1E28'; g.font = 'bold 34px sans-serif'; g.fillText('Sample approval letter', 50, 90)
  g.font = '22px sans-serif'
  ;['This is a placeholder for the demo.', 'A real request would show a signed letter', 'or a room booking here.'].forEach((t, i) => g.fillText(t, 50, 150 + i * 34))
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'))
  return new File([blob], 'sample-approval-letter.png', { type: 'image/png' })
}

// Rebuild the samples once a day; events people added are left alone.
async function seed(db, force = false) {
  const today = campusNow().date
  const rows = await done(table(db, 'readonly').getAll())
  if (!force && rows.some((e) => e.sample && e.seeded === today)) return
  const samples = makeSamples(today, await sampleProof())
  await write(db, (t) => samples.forEach((e) => t.put({ ...e, seeded: today })))
}

const all = async () => done(table(await open(), 'readonly').getAll())
const get = async (id) => done(table(await open(), 'readonly').get(id))
async function save(event) {
  await write(await open(), (t) => t.put(event))
  changed()
}

// Students
export const listPublic = async () => (await all()).map(toPublic).filter(Boolean)
export const getPublic = async (id) => { const e = await get(id); return (e && toPublic(e)) || null }

// Organisers
const FORM = ['title', 'dept', 'organiser', 'about', 'speaker', 'audience', 'poster', 'proof', 'contactName', 'contactEmail', 'faculty']
function clean(form) {
  const sessions = sessionsOf(form)
  const { venue, date, start, end } = sessions[0]
  return { ...Object.fromEntries(FORM.map((k) => [k, typeof form[k] === 'string' ? form[k].trim() : form[k]])), sessions, venue, date, start, end }
}
function check(form, saved) {
  if (Object.keys(validate(form, campusNow(), saved)).length) throw new Error('Some details are missing or wrong.')
}
export async function submit(form) {
  check(form)
  const event = { ...clean(form), id: crypto.randomUUID(), token: crypto.randomUUID(), status: 'pending', note: '', submittedAt: new Date().toISOString() }
  await save(event)
  return event.token
}
export const getByToken = async (token) => (await all()).find((e) => e.token === token) ?? null
export async function resubmit(token, form) {
  const e = await getByToken(token)
  if (e?.status !== 'changes') throw new Error('This request can no longer be edited.')
  check({ ...form, sample: e.sample }, sessionsOf(e))
  await save({ ...e, ...clean(form), status: 'pending', note: '', submittedAt: new Date().toISOString() })
}

// Admins
export const listAll = all
export async function decide(id, to, note = '') {
  const e = await get(id)
  if (!e || !canMove(e.status, to)) throw new Error('This event was already changed. Check its new status.')
  if (needsReason(to) && !note.trim()) throw new Error('Write a reason first.')
  await save({ ...e, status: to, note: needsReason(to) ? note.trim() : '' })
}
export async function edit(id, form) {
  const e = await get(id)
  check({ ...form, sample: e.sample }, sessionsOf(e))
  await save({ ...e, ...clean(form) })
}
async function finished(id) {
  const e = await get(id)
  if (!e || !allOver(e, campusNow())) throw new Error('Only events that are over can be hidden or deleted.')
  return e
}
export async function hide(id, hidden) { await save({ ...(await finished(id)), hidden }) }
export async function remove(id) {
  await finished(id)
  await write(await open(), (t) => t.delete(id))
  changed()
}
// Demo photos last until the page is reloaded.
let photos = []
export const listPhotos = async () => photos
export async function addPhoto(file, caption) { photos = [{ id: crypto.randomUUID(), url: URL.createObjectURL(file), caption }, ...photos]; changed() }
export async function removePhoto({ id }) { photos = photos.filter((p) => p.id !== id); changed() }
export const proofUrl = async (file) => URL.createObjectURL(file)
export const adminAccess = async () => (sessionStorage.getItem('demo-admin') === '1' ? 'in' : 'out')
export async function signIn() { sessionStorage.setItem('demo-admin', '1'); changed() }
export async function signOut() { sessionStorage.removeItem('demo-admin'); changed() }
export async function resetDemo() {
  const db = await open()
  await write(db, (t) => t.clear())
  await seed(db, true)
  changed()
}
