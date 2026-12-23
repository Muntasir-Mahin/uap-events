import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router'
import { ACROSS, DEPARTMENTS, VENUES, allOver, byTime, dept, formatDate, formatTime, isFrom, isLive, isOver, perSession, relativeDay, sessionsOf, venueToday } from '../lib/events'
import { isDemo, listPublic } from '../lib/store'
import { useClock, useStore, useTitle } from '../lib/hooks'
import FilmStrip from '../components/FilmStrip'
import Loading from '../components/Loading'
import Poster from '../components/Poster'
import Stage from '../components/Stage'
import auditorium from '../assets/place-auditorium.jpg'
import plaza from '../assets/place-plaza.jpg'

const SHORT = { weekday: 'short', day: 'numeric', month: 'short' }
const eventLink = (e) => <Link to={`/event/${e.id}`}>{e.title}</Link>
// Sessions of the same event share one poster.
const byEvent = (rows) => [...new Set(rows.map((r) => r.id))].map((id) => rows.filter((r) => r.id === id))

function Pinned({ rows, now }) {
  const [e] = rows
  const off = e.status === 'cancelled'
  return (
    <li className={off ? 'pinned off' : 'pinned'}>
      <Link to={`/event/${e.id}`}>
        <span className="sheet"><Poster event={e} alt="" />{off && <span className="strip">Cancelled</span>}</span>
        <span className="caption">
          <span className="caption-title">{e.title}</span>
          <span className="quiet-text">{e.organiser}, {dept(e.dept).name}</span>
          {rows.map((r) => <span key={r.date + r.start + r.venue}><b>{off ? `Was ${formatTime(r.start)}` : isLive(r, now) ? `On now, until ${formatTime(r.end)}` : `${formatTime(r.start)} to ${formatTime(r.end)}`}</b><br />{r.venue}</span>)}
        </span>
      </Link>
    </li>
  )
}

// Dates down the side, a ticket for each event along the line, and the poster of whichever one
// you point at in a lit case, like the ones outside a theatre.
const FIRST = 6
function Timeline({ events: every, now, example }) {
  const [picked, setPicked] = useState(null)
  const [open, setOpen] = useState(false)
  const list = useRef(null)
  // A long list starts short. One extra event is not worth a button.
  const events = open || every.length <= FIRST + 1 ? every : every.slice(0, FIRST)
  const hidden = every.length - events.length

  // The poster also follows the scroll: first ticket at the top of the list, last one at the bottom.
  useEffect(() => {
    const follow = () => {
      const stops = [...list.current.querySelectorAll('.stop[data-id]')]
      const { top, height } = list.current.getBoundingClientRect()
      const edge = 180, room = innerHeight - 2 * edge
      if (top > innerHeight || top + height < 0) return
      const line = edge + room * Math.min(1, Math.max(0, (edge - top) / Math.max(1, height - room)))
      const far = (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - line) }
      const at = stops.find((el) => el.matches(':hover')) ?? stops.reduce((a, b) => (far(b) < far(a) ? b : a))
      setPicked(at.dataset.id)
    }
    addEventListener('scroll', follow, { passive: true })
    return () => removeEventListener('scroll', follow)
  }, [])

  const showMore = () => {
    flushSync(() => setOpen(true))
    list.current.querySelectorAll('.stop[data-id] a')[FIRST]?.focus({ preventScroll: true }) // the button is gone, so move on to the first new ticket
  }
  const shown = (events.find(([e]) => e.id === picked) ?? events[0])[0]
  const days = [...new Set(events.map(([e]) => e.date))]
  return (
    <div className="timeline">
      <ol className="days" ref={list}>
        {days.map((date) => (
          <li className="day" key={date}>
            <h3>
              {example ? <><strong className="any">Any</strong><span>day you<br />choose</span></> : <>
                <strong>{formatDate(date, { day: 'numeric' })}</strong>
                <span>{formatDate(date, { month: 'long' })}<br />{relativeDay(date, now.date) === 'Tomorrow' ? 'Tomorrow' : formatDate(date, { weekday: 'long' })}</span>
              </>}
            </h3>
            <ul>
              {events.filter(([e]) => e.date === date).map((rows) => {
                const [e] = rows
                const off = e.status === 'cancelled'
                const [clock, half] = formatTime(e.start).split('\u00a0')
                return (
                  <li key={e.id} data-id={e.id} className={`stop ${e.venue.toLowerCase()}${e.id === shown.id ? ' picked' : ''}${off ? ' off' : ''}`} onMouseEnter={() => setPicked(e.id)} onFocus={() => setPicked(e.id)}>
                    <Link to={example ? '/submit' : `/event/${e.id}`}>
                      <span className="stop-ticket">
                        <span className="stop-stub"><span className="stop-time"><strong>{clock}</strong> {half}</span> <span>{e.venue}</span></span>
                        <span className="stop-body">
                          <Poster event={e} alt="" />
                          <span className="stop-text">
                            {example && <b className="example-tag">Example</b>}
                            <span className="stop-title">{e.title}</span>
                            {off && <b className="off-note">Cancelled</b>}
                            {rows.length === 1
                              ? <span>Until {formatTime(e.end)}</span>
                              : rows.slice(1, 2).map((r) => <span key={r.date + r.start + r.venue}>Then {r.date !== date && `${formatDate(r.date, SHORT)}, `}{formatTime(r.start)}, {r.venue}{rows.length > 2 && `, and ${rows.length - 2} more`}</span>)}
                            <span className="quiet-text stop-by">{e.organiser}, {dept(e.dept).name}</span>
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
        <li className="day open-day">
          <ul><li className="stop">{hidden > 0 ? <button className="btn quiet" onClick={showMore}>Show {hidden} more events</button> : <Link to="/submit"><span className="stop-title">Your event could be next</span><span className="open-link">Submit an event</span></Link>}</li></ul>
        </li>
      </ol>
      <div className={`case ${shown.venue.toLowerCase()}`} aria-hidden="true">
        <Link key={shown.id} to={example ? '/submit' : `/event/${shown.id}`} tabIndex={-1}>
          <span className="sheet"><Poster event={shown} alt="" />{example && <span className="strip">Example</span>}</span>
          <span className="case-about">{shown.about}</span>
          <span className="case-more">{example ? 'Submit yours' : 'See the event'}</span>
        </Link>
      </div>
    </div>
  )
}

// Shown, clearly marked, while nothing at all is booked, such as in a semester break.
const EXAMPLES = [
  { id: 'sample-1', title: 'AI in Healthcare', dept: 'cse', organiser: 'Programming club', venue: 'Auditorium', start: '10:00', end: '12:30', about: 'A talk, a contest or a prize giving. Its poster and a few lines about it go here.' },
  { id: 'sample-3', title: 'Winter Book Fair', dept: 'central', organiser: 'Literary club', venue: 'Plaza', start: '11:00', end: '17:00', about: 'A fair or an exhibition in the plaza, with its opening hours on the ticket.' },
  { id: 'sample-8', title: 'Solar for Dhaka Rooftops', dept: 'eee', organiser: 'Robotics and energy club', venue: 'Auditorium', start: '15:00', end: '17:00', about: 'A seminar or a workshop. Students can save the time to their calendar.' },
].map((e) => [{ ...e, date: '', status: 'approved' }])

const PLACES = [
  { venue: 'Auditorium', photo: auditorium, line: 'Rows of blue seats and one stage.', text: 'The room for talks, finals and ceremonies: anything that deserves everyone’s full attention.' },
  { venue: 'Plaza', photo: plaza, line: 'The open heart of the building.', text: 'Stalls and exhibitions fill the floor, and the balconies above become the best seats.' },
]
function Places({ rows, now, loading }) {
  return (
    <section className="places" aria-labelledby="places">
      <h2 id="places">Two places where it all happens</h2>
      {PLACES.map(({ venue, photo, line, text }) => {
        const next = rows.filter((r) => r.venue === venue && r.status === 'approved' && !isOver(r, now)).sort(byTime).slice(0, 3)
        return (
          <article className={`place ${venue.toLowerCase()}`} key={venue}>
            <div className="place-text">
              <h3>{venue}</h3>
              <p className="place-line">{line}</p>
              <p>{text}</p>
              <h4>Next in here</h4>
              {next.length
                ? <ul>{next.map((r) => <li key={r.id + r.date + r.start}>{eventLink(r)}<span>{r.date === now.date ? 'Today' : formatDate(r.date, SHORT)}, {formatTime(r.start)}</span></li>)}</ul>
                : loading ? <p>Loading…</p> : <p>Nothing booked yet. <Link to="/submit">Submit an event</Link></p>}
            </div>
            <img src={photo} alt={venue === 'Auditorium' ? 'A prize giving on the UAP auditorium stage, seen from the blue seats' : 'The UAP plaza from a balcony, with students around a giant line track'} loading="lazy" />
          </article>
        )
      })}
    </section>
  )
}

export default function Home() {
  useTitle('')
  const { now } = useClock()
  const { data: events, error } = useStore(listPublic)
  const [params, setParams] = useSearchParams()
  const by = params.get('dept') ?? ''
  const at = params.get('place') ?? ''
  const filtered = !!(by || at)
  const matches = (e) => isFrom(e, by) && (!at || e.venue === at)
  // The board above can grow or shrink with the filters, so hold Coming up still on the screen.
  const comingRef = useRef(null)
  const heldAt = useRef(null)
  const hold = () => { heldAt.current = comingRef.current.getBoundingClientRect().top }
  useLayoutEffect(() => {
    if (heldAt.current === null) return
    window.scrollBy({ top: comingRef.current.getBoundingClientRect().top - heldAt.current, behavior: 'instant' })
    heldAt.current = null
  }, [by, at])
  const STAY = { replace: true, preventScrollReset: true, state: { stay: true } }
  const showAll = () => setParams({}, STAY)
  const set = (key, value) => { hold(); setParams((p) => { value ? p.set(key, value) : p.delete(key); return p }, STAY) }

  if (error && !events) return <div className="page"><h1>Events could not load</h1><p>{isDemo ? 'This browser blocked storage for the demo. Turn off private browsing, then reload the page.' : error.message}</p></div>

  const rows = perSession(events ?? [])
  const open = rows.filter((e) => !isOver(e, now)).sort(byTime)
  const quiet = !!events && !open.length
  const board = byEvent(open.filter((e) => e.date === now.date && matches(e))).sort(([a], [b]) => (a.status === 'cancelled') - (b.status === 'cancelled') || isLive(b, now) - isLive(a, now) || byTime(a, b))
  // The stage already shows one event per place, so the board only appears when there is more to see,
  // or when someone asks for one department or place.
  const onStage = VENUES.map((v) => venueToday(rows, v, now).main?.id)
  const showBoard = filtered ? board.length > 0 : board.some(([e]) => !onStage.includes(e.id))
  const coming = byEvent(open.filter((e) => e.date > now.date && matches(e)))
  const finished = (events ?? []).filter((e) => e.status === 'approved' && allOver(e, now)).sort((a, b) => byTime(sessionsOf(b).at(-1), sessionsOf(a).at(-1))).slice(0, 6)

  return (
    <>
      <Stage rows={rows} now={now} loading={!events} />

      {quiet && <FilmStrip />}

      {/* Links to a department land here: on today's events if it has any, otherwise on Coming up. */}
      <div id="events" />
      {showBoard && (
        <section className="today" aria-labelledby="today">
          <h2 id="today">On the board today</h2>
          {filtered && <p className="only">Showing {by && `${dept(by).name} `}events{at && ` in the ${at.toLowerCase()}`} only. <button className="link" onClick={showAll}>Show all events</button></p>}
          <ul className="wall">{board.map((r) => <Pinned key={r[0].id} rows={r} now={now} />)}</ul>
        </section>
      )}

      <section className="coming" id="coming" ref={comingRef} aria-labelledby="coming-title">
        <div className="coming-head">
          <h2 id="coming-title">Coming up</h2>
          {!quiet && <div className="filters">
            <label>From
              <select value={by} onChange={(e) => set('dept', e.target.value)}>
                <option value="">All</option>
                {[...ACROSS, ...DEPARTMENTS].map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label>Place
              <select value={at} onChange={(e) => set('place', e.target.value)}>
                <option value="">All</option>
                {VENUES.map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
          </div>}
          {quiet && <p className="quiet-lead">Nothing is booked yet. These are examples of how events will look here.</p>}
        </div>
        {!events && <Loading>Loading the coming events</Loading>}
        {coming.length > 0 && <Timeline events={coming} now={now} />}
        {quiet && <Timeline events={EXAMPLES} now={now} example />}
        {events && !quiet && !coming.length && (
          <div className="empty">
            <p className="empty-title">{!filtered ? 'The next date is still open.' : showBoard ? 'Nothing after today yet.' : 'Nothing here matches yet.'}</p>
            {filtered && showBoard && <p><Link to={{ search: params.toString(), hash: '#events' }}>See what’s on today</Link></p>}
            {filtered ? <button className="btn" onClick={() => { hold(); showAll() }}>Show all events</button> : <><p>Planning something? Yours could be the first event on this page.</p><Link className="btn" to="/submit">Submit an event</Link></>}
          </div>
        )}
      </section>

      <Places rows={rows} now={now} loading={!events} />
      {!quiet && <FilmStrip />}

      {finished.length > 0 && (
        <section className="finished" aria-labelledby="finished">
          <h2 id="finished">Just finished</h2>
          <ul>{finished.map((e) => <li key={e.id}><Link to={`/event/${e.id}`}><Poster event={e} alt="" /><span className="caption-title">{e.title}</span><span>{formatDate(sessionsOf(e).at(-1).date, SHORT)}, {dept(e.dept).name}</span></Link></li>)}</ul>
        </section>
      )}

      <section className="invite" aria-labelledby="invite">
        <div className="invite-lead">
          <h2 id="invite">Your event could be up there</h2>
          <p>Any UAP club, department or office can ask for a place on the board. You don’t need an account.</p>
          <Link className="btn lamp" to="/submit">Submit an event</Link>
        </div>
        <ol>
          <li><h3>Send one form</h3><p>Add your poster, your proof of approval, and every place and time your event uses.</p></li>
          <li><h3>An admin checks it</h3><p>They look at your proof and check that nobody else has the place. Follow the decision on your private link.</p></li>
          <li><h3>Students see it here</h3><p>Your poster goes on the board, with a page you can share and a calendar button.</p></li>
        </ol>
      </section>
    </>
  )
}
