import { Link } from 'react-router'
import { ACROSS, DEPARTMENTS } from '../lib/events'

// The auditorium from the stage: curved rows of seats, with one lit.
const ROWS = Array.from({ length: 6 }, (_, r) => {
  const radius = 560 + r * 74
  const count = 27 + r * 4
  return Array.from({ length: count }, (_, i) => {
    const a = ((i / (count - 1)) * 116 - 58) * (Math.PI / 180)
    return { x: 700 + Math.sin(a) * radius * 1.12, y: 690 - Math.cos(a) * radius * 0.62 + r * 6, turn: a * 34, r, i }
  })
}).flat()

function Seats() {
  return (
    <svg className="seats" viewBox="0 105 1400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {ROWS.map((s) => <rect key={`${s.r}-${s.i}`} x={s.x - 14} y={s.y - 13} width="28" height="24" rx="7" transform={`rotate(${s.turn} ${s.x} ${s.y})`} className={s.r === 2 && s.i === 21 ? 'lit' : undefined} />)}
    </svg>
  )
}

export default function Footer({ isAdmin }) {
  return (
    <footer className="foot">
      <Seats />
      <div className="foot-in">
        <div className="foot-lead">
          <p className="foot-title">There’s a seat for you.</p>
          <p>Events in the auditorium and plaza at the University of Asia Pacific.</p>
        </div>
        <nav aria-label="Events by organiser">
          <h2>Events from</h2>
          <ul className="foot-depts">{[...ACROSS, ...DEPARTMENTS].map((d) => <li key={d.id}><Link to={`/?dept=${d.id}#events`}>{d.name}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Site">
          <h2>This site</h2>
          <ul><li><Link to="/">What’s on</Link></li><li><Link to="/submit">Submit an event</Link></li>{isAdmin && <li><Link to="/admin">Admin</Link></li>}</ul>
        </nav>
        <div>
          <h2>Find us</h2>
          <address>University of Asia Pacific<br />74/A Green Road<br />Dhaka 1205</address>
          <a href="https://www.google.com/maps/search/?api=1&query=University%20of%20Asia%20Pacific%2C%20Green%20Road%2C%20Dhaka" target="_blank" rel="noreferrer">Open in Maps</a>
        </div>
        <p className="made">
          Made by
          <a href="https://www.linkedin.com/in/mohammad-mahin-8676671b2" target="_blank" rel="noreferrer">
            Muntasir Mahin
            <svg viewBox="0 0 24 24" width="22" height="22" role="img" aria-label="on LinkedIn"><path fill="currentColor" d="M20.4 2H3.6C2.7 2 2 2.7 2 3.6v16.8c0 .9.7 1.6 1.6 1.6h16.8c.9 0 1.6-.7 1.6-1.6V3.6c0-.9-.7-1.6-1.6-1.6ZM8 19H5V9.6h3V19ZM6.500 8.300a1.750 1.750 0 1 1 0-3.500 1.750 1.750 0 0 1 0 3.500ZM19 19h-3v-4.600c0-1.100 0-2.500-1.500-2.500s-1.800 1.200-1.800 2.400V19h-3V9.600h2.900v1.300c.4-.8 1.400-1.600 2.900-1.600 3.100 0 3.600 2 3.600 4.700V19Z" /></svg>
          </a>
        </p>
      </div>
    </footer>
  )
}
