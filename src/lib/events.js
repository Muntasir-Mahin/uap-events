// The rules of the site, with no browser or storage code, so they can be tested
// and reused unchanged when the demo store is replaced by a real database.

export const DEPARTMENTS = [
  { id: 'cse', name: 'CSE', full: 'Computer Science and Engineering' },
  { id: 'eee', name: 'EEE', full: 'Electrical and Electronic Engineering' },
  { id: 'civil', name: 'Civil', full: 'Civil Engineering' },
  { id: 'arch', name: 'Architecture', full: 'Architecture' },
  { id: 'pharmacy', name: 'Pharmacy', full: 'Pharmacy' },
  { id: 'law', name: 'Law', full: 'Law' },
  { id: 'english', name: 'English', full: 'English' },
  { id: 'bba', name: 'BBA', full: 'Business Administration' },
]
// Events that do not belong to one department.
export const ACROSS = [
  { id: 'central', name: 'Central club', full: 'Central club' },
  { id: 'uap', name: 'Whole university', full: 'Whole university' },
]
export const VENUES = ['Auditorium', 'Plaza']
export const AUDIENCES = ['Everyone at UAP', 'This department only', 'Open to the public']

export const dept = (id) => [...ACROSS, ...DEPARTMENTS].find((d) => d.id === id) ?? DEPARTMENTS[0]
export const isAcross = (id) => ACROSS.some((d) => d.id === id)
export const audiencesFor = (id) => AUDIENCES.filter((a) => a !== 'This department only' || !isAcross(id))
// An event of the whole university belongs to every department too.
export const isFrom = (e, id) => !id || e.dept === id || (e.dept === 'uap' && !isAcross(id))

// Bangladesh is UTC+6 all year, so the campus clock never depends on the visitor's device.
export function campusNow(d = new Date()) {
  const iso = new Date(d.getTime() + 6 * 3600e3).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}\u00a0${h < 12 ? 'AM' : 'PM'}`
}

export function formatDate(date, opts = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(',', '')
}

export function relativeDay(date, today) {
  if (date === today) return 'Today'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return formatDate(date)
}

// Where and when an event happens, earliest first. Events saved before sessions existed have just one.
export const sessionsOf = (e) => (e.sessions?.length ? [...e.sessions].sort(byTime) : [{ label: '', venue: e.venue, date: e.date, start: e.start, end: e.end }])
// One row per session, each carrying the details of its event.
export const perSession = (events) => events.flatMap((e) => sessionsOf(e).map((s) => ({ ...e, ...s })))
export const allOver = (e, now) => sessionsOf(e).every((s) => isOver(s, now))
const overlap = (a, b) => a.venue === b.venue && a.date === b.date && a.start < b.end && b.start < a.end

export const byTime = (a, b) => (a.date + a.start).localeCompare(b.date + b.start)
export const isOver = (e, now) => e.date < now.date || (e.date === now.date && e.end <= now.time)
export const isLive = (e, now) => e.date === now.date && e.start <= now.time && now.time < e.end

// What one venue should show right now.
export function venueToday(events, venue, now) {
  const here = events.filter((e) => e.venue === venue).sort(byTime)
  const open = here.filter((e) => e.status === 'approved' && !isOver(e, now))
  const today = open.filter((e) => e.date === now.date)
  const main = today.find((e) => isLive(e, now)) ?? today[0] ?? null
  return {
    main,
    live: !!main && isLive(main, now),
    rest: today.filter((e) => e !== main),
    cancelled: here.filter((e) => e.status === 'cancelled' && e.date === now.date && !isOver(e, now)),
    hadEvents: here.some((e) => e.status === 'approved' && e.date === now.date),
    nextDay: open.find((e) => e.date > now.date) ?? null,
  }
}

// What the clock above the stage counts to: the next start, or the end of what is on
// when nothing else starts today. Also how many events are on right now.
export function headline(rows, now) {
  const open = rows.filter((r) => r.status === 'approved' && !isOver(r, now)).sort(byTime)
  const on = open.filter((r) => isLive(r, now)).sort((a, b) => a.end.localeCompare(b.end))
  const next = open.find((r) => !isLive(r, now))
  const starts = !!next && (!on.length || next.date === now.date)
  return { live: new Set(on.map((r) => r.id)).size, event: (starts ? next : on[0]) ?? null, starts }
}

export const campusMs = (date, time) => Date.parse(`${date}T${time}:00+06:00`)
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const two = (n) => String(n).padStart(2, '0')
  const days = Math.floor(s / 86400)
  return [
    ...(days ? [[String(days), days === 1 ? 'day' : 'days']] : []),
    [two(Math.floor(s / 3600) % 24), 'hr'], [two(Math.floor(s / 60) % 60), 'min'], [two(s % 60), 'sec'],
  ]
}

// Published events in the same place whose times overlap this one.
export function findClashes(event, events) {
  const mine = sessionsOf(event).filter((s) => s.venue && s.date && s.start && s.end)
  const others = perSession(events.filter((e) => e.id !== event.id && e.status === 'approved'))
  return others.filter((o) => mine.some((s) => overlap(s, o)))
}

// Which decisions an admin may make from each status.
const MOVES = {
  pending: ['approved', 'changes', 'rejected'],
  changes: ['rejected'],
  approved: ['cancelled'],
  rejected: ['pending'],
  cancelled: ['approved'],
}
export const canMove = (from, to) => (MOVES[from] ?? []).includes(to)
export const needsReason = (to) => ['changes', 'rejected', 'cancelled'].includes(to)

// Students only ever receive these fields. Proof, contacts and the private link stay out.
const PUBLIC_FIELDS = ['id', 'status', 'title', 'dept', 'organiser', 'venue', 'date', 'start', 'end', 'sessions', 'about', 'speaker', 'audience', 'poster', 'sample']
export function toPublic(e) {
  if ((e.status !== 'approved' && e.status !== 'cancelled') || e.hidden) return null
  const out = Object.fromEntries(PUBLIC_FIELDS.map((k) => [k, e[k]]))
  if (e.status === 'cancelled') out.note = e.note
  return out
}

const MB = 1024 * 1024
const IMAGE = ['image/jpeg', 'image/png', 'image/webp']
function fileError(file, types, kind, missing) {
  if (!file) return missing
  if (!types.includes(file.type)) return `Choose a ${kind} file.`
  // Photos are shrunk before they are stored, so they may start larger than a PDF.
  const max = file.type === 'application/pdf' ? 5 : 15
  if (file.size > max * MB) return `This file is over ${max} MB. Choose a smaller one.`
}

export const MAX_SESSIONS = 6
const sameSlot = (a, b) => ['venue', 'date', 'start', 'end'].every((k) => a[k] === b[k])

// Errors for each session, with keys like "s0.date". Sessions already saved may be in the past.
function validateSessions(list, now, saved) {
  const errors = {}
  const first = list.map((s) => s.date).filter(Boolean).sort()[0]
  list.forEach((s, i) => {
    const bad = (key, message) => { errors[`s${i}.${key}`] ??= message }
    const old = saved.some((o) => sameSlot(o, s))
    if ((s.label ?? '').length > 60) bad('label', 'Keep this under 60 characters.')
    if (!VENUES.includes(s.venue)) bad('venue', 'Choose a place.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date ?? '')) bad('date', 'Choose a date.')
    else if (!old && s.date < now.date) bad('date', 'This date has passed. Choose today or later.')
    else if (s.date > addDays(now.date, 365)) bad('date', 'Choose a date within one year.')
    else if (s.date > addDays(first, 60)) bad('date', 'Keep all sessions within 60 days of the first one.')
    if (!s.start) bad('start', 'Choose a start time.')
    if (!s.end) bad('end', 'Choose an end time.')
    else if (s.start && s.end <= s.start) bad('end', 'The end time must be after the start time.')
    else if (!old && s.date === now.date && s.end <= now.time) bad('end', 'This time has passed.')
    if (list.slice(0, i).some((o) => overlap(o, s))) bad('start', 'This overlaps another session in the same place.')
  })
  return errors
}

export function validate(f, now, saved = []) {
  const errors = {}
  const need = (key, message, max = 120) => {
    const v = (f[key] ?? '').trim()
    if (!v) errors[key] = message
    else if (v.length > max) errors[key] = `Keep this under ${max} characters.`
  }
  need('title', 'Enter the event name.', 90)
  need('organiser', 'Enter the club, office or team running the event.', 80)
  need('about', 'Say what will happen at the event.', 600)
  need('contactName', 'Enter your name.', 80)
  need('faculty', 'Enter the faculty member who can confirm this event.', 120)
  if ((f.speaker ?? '').length > 120) errors.speaker = 'Keep this under 120 characters.'
  if (![...ACROSS, ...DEPARTMENTS].some((d) => d.id === f.dept)) errors.dept = 'Choose who the event is from.'
  if (!audiencesFor(f.dept).includes(f.audience)) errors.audience = 'Choose who can attend.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((f.contactEmail ?? '').trim())) errors.contactEmail = 'Enter an email address, like name@example.com.'
  Object.assign(errors, validateSessions(f.sessions ?? sessionsOf(f), now, saved))
  if (!f.sample) {
    const poster = fileError(f.poster, IMAGE, 'JPG, PNG or WebP', 'Add the event poster.')
    const proof = fileError(f.proof, [...IMAGE, 'application/pdf'], 'JPG, PNG, WebP or PDF', 'Add an approval letter or room booking.')
    if (poster) errors.poster = poster
    if (proof) errors.proof = proof
  }
  return errors
}

const icsText = (s = '') => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const icsTime = (date, time) => new Date(`${date}T${time}:00+06:00`).toISOString().replace(/[-:]|\.\d{3}/g, '')
export function toCalendar(e, stamp = new Date()) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UAP Events//EN',
    ...sessionsOf(e).flatMap((s, i) => [
      'BEGIN:VEVENT',
      `UID:${e.id}${i ? `-${i + 1}` : ''}@uap-events`,
      `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
      `DTSTART:${icsTime(s.date, s.start)}`,
      `DTEND:${icsTime(s.date, s.end)}`,
      `SUMMARY:${icsText(s.label ? `${e.title}: ${s.label}` : e.title)}`,
      `LOCATION:${icsText(`UAP ${s.venue}`)}`,
      `DESCRIPTION:${icsText(e.about)}`,
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].join('\r\n')
}
