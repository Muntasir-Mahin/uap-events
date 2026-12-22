import { formatDate, formatTime, sessionsOf } from '../lib/events'

const line = (s) => `${s.venue}, ${formatDate(s.date)}, ${formatTime(s.start)} to ${formatTime(s.end)}`

// Where and when, as one line, or as a list when the event has several sessions.
export default function Sessions({ event }) {
  const all = sessionsOf(event)
  if (all.length === 1) return <p className="lead">{line(all[0])}</p>
  return <ul className="lead sessions">{all.map((s, i) => <li key={i}>{s.label && <b>{s.label}: </b>}{line(s)}</li>)}</ul>
}
