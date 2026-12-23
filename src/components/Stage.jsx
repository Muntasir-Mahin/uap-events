import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { VENUES, campusMs, countdown, formatDate, formatTime, headline, relativeDay, venueToday } from '../lib/events'
import { useClock } from '../lib/hooks'
import { Seats } from './Loading'
import Poster from './Poster'
import auditorium from '../assets/auditorium.jpg'
import plaza from '../assets/plaza.jpg'

const PHOTOS = { Auditorium: auditorium, Plaza: plaza }

// Hangs on the stage while a place has nothing booked.
const BlankPoster = () => (
  <span className="poster blank"><svg viewBox="0 0 300 400">
    <rect x="16" y="16" width="268" height="368" rx="10" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="11 9" />
    <circle cx="66" cy="72" r="24" fill="currentColor" /><path d="M66 60v24M54 72h24" stroke="#fffdf9" strokeWidth="4" strokeLinecap="round" />
    <text x="42" y="222">Your</text><text x="42" y="282">poster</text><text x="42" y="342">goes here</text>
  </svg></span>
)

// One place: its photo, the poster of what is on there, and when.
function Scene({ venue, rows, now, loading }) {
  const { main, live, rest, nextDay, hadEvents } = venueToday(rows, venue, now)
  const e = main ?? nextDay
  const day = nextDay && relativeDay(nextDay.date, now.date) === 'Tomorrow' ? 'Tomorrow' : nextDay && formatDate(nextDay.date, { weekday: 'long', day: 'numeric', month: 'short' })
  return (
    <article className={`scene ${venue.toLowerCase()}${live ? ' live' : ''}`}>
      <img className="scene-photo" src={PHOTOS[venue]} alt="" fetchPriority="high" />
      <i className="beam" aria-hidden="true" />
      <div className="scene-text">
        <h2>{venue}</h2>
        {e ? <p className="scene-title"><Link to={`/event/${e.id}`}>{e.title}</Link></p> : <p className="scene-title">{loading ? 'Loading…' : hadEvents ? 'Finished for today' : 'Nothing booked yet'}</p>}
        {loading && <div className="loading"><Seats /></div>}
        {main && <p className="scene-when">{live ? <><b>On now</b> until {formatTime(main.end)}</> : <>Today, {formatTime(main.start)} to {formatTime(main.end)}</>}</p>}
        {!main && nextDay && <p className="scene-when">{day}, {formatTime(nextDay.start)}</p>}
        {!e && !loading && <Link className="btn lamp" to="/submit">Submit an event</Link>}
        {rest.length > 0 && <p className="scene-then">Then: {rest[0].title}, {formatTime(rest[0].start)}</p>}
      </div>
      {!e && !loading && <Link className="scene-poster" to="/submit" tabIndex={-1} aria-hidden="true"><span className="sheet"><BlankPoster /></span></Link>}
      {e && <Link className="scene-poster" to={`/event/${e.id}`} tabIndex={-1} aria-hidden="true"><span className="sheet"><Poster event={e} alt="" /></span></Link>}
    </article>
  )
}

// The stage clock. It counts to the next start, or to the end of what is on when nothing else starts today.
function StageClock({ event, starts }) {
  const { now, preview } = useClock()
  const [ms, setMs] = useState(() => Date.now())
  // In the demo the page can pretend it is another time of day.
  const [shift, setShift] = useState(0)
  useEffect(() => { setShift(preview ? campusMs(now.date, preview) - Date.now() : 0) }, [preview]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => setMs(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = starts ? event.start : event.end
  const parts = countdown(campusMs(event.date, time) - ms - shift)
  return (
    <div className="clock">
      <p><Link to={`/event/${event.id}`}>{event.title}</Link> <span className="nowrap">{starts ? 'starts in' : 'ends in'}</span><span className="sr"> {parts.slice(0, -1).map((p) => p.join(' ')).join(' ')}</span></p>
      <div className="clock-face" aria-hidden="true">
        {parts.map(([n, unit]) => <span key={unit}><b>{n}</b>{unit}</span>)}
      </div>
    </div>
  )
}

// The curtains open and the posters drop in once per visit. The words are in front, so nothing has to wait.
function useFirstVisit() {
  const [first] = useState(() => { try { return !sessionStorage.getItem('curtain') } catch { return false } })
  useEffect(() => { try { sessionStorage.setItem('curtain', 'open') } catch { /* private browsing */ } }, [])
  return first
}

// A soft light follows the mouse across the stage.
function moveTorch(e) {
  if (e.pointerType !== 'mouse') return
  const box = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
}

export default function Stage({ rows, now, loading }) {
  const opening = useFirstVisit()
  const { live, event, starts } = headline(rows, now)
  return (
    <section className={opening ? 'hero opening' : 'hero'}>
      <div className="pelmet">
        <h1>Today at UAP</h1>
        <div className="pelmet-side">
          <p className="pelmet-date">{formatDate(now.date)}{live > 0 && <b className="onnow">{live} on now</b>}</p>
          {event && <StageClock event={event} starts={starts} />}
          {!event && !loading && <p className="pelmet-quiet">No events are booked right now. New ones show up here first.</p>}
        </div>
      </div>
      <div className="scenes" onPointerMove={moveTorch}>
        {VENUES.map((v) => <Scene key={v} venue={v} rows={rows} now={now} loading={loading} />)}
        <i className="torch" aria-hidden="true" />
        <div className="curtains" aria-hidden="true"><i className="drape left" /><i className="drape right" /></div>
      </div>
    </section>
  )
}
