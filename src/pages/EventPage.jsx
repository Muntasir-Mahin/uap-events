import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { allOver, dept, formatDate, formatTime, isLive, isOver, sessionsOf, toCalendar } from '../lib/events'
import { getPublic, listPublic } from '../lib/store'
import { recall, useClock, useStore, useTitle } from '../lib/hooks'
import { PageLoading } from '../components/Loading'
import Poster from '../components/Poster'
import Ticket, { StubTime } from '../components/Ticket'

export default function EventPage() {
  const { id } = useParams()
  // Someone who comes from the home page already has this event, so it opens without a wait.
  const { data: e, error, loading } = useStore(() => getPublic(id), id, () => recall(listPublic)?.find((x) => x.id === id))
  const { now } = useClock()
  const [shared, setShared] = useState('')
  useTitle(e?.title)
  if (loading) return <PageLoading>Loading the event</PageLoading>
  if (error && !e) return <div className="page"><h1>This event could not load</h1><p>{error.message}</p></div>
  if (!e) return <div className="page"><h1>Event not found</h1><p>It may have been removed, or it is still being checked. <Link to="/">See what’s on</Link></p></div>
  const d = dept(e.dept)

  function addToCalendar() {
    const url = URL.createObjectURL(new Blob([toCalendar(e)], { type: 'text/calendar' }))
    Object.assign(document.createElement('a'), { href: url, download: `${e.title.replace(/[^\p{L}\p{N}]+/gu, '-')}.ics` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: e.title, url: location.href })
      else { await navigator.clipboard.writeText(location.href); setShared('Link copied') }
    } catch (err) {
      if (err.name !== 'AbortError') setShared('Copy the link from the address bar.')
    }
  }

  const sessions = sessionsOf(e)
  const state = e.status === 'cancelled' ? 'Cancelled' : sessions.some((s) => isLive(s, now)) ? 'On now' : allOver(e, now) ? 'Finished' : ''
  return (
    <article className="event">
      <div className="event-poster"><span className="sheet"><Poster event={e} /></span></div>
      <div className="event-text">
        <h1>{e.title}</h1>
        {state && <p className={`event-state${state === 'On now' ? ' live' : ''}`}>{state}{e.status === 'cancelled' && e.note && <span>{e.note}</span>}</p>}
        <ul className="event-tickets">
          {sessions.map((s, i) => {
            const live = e.status === 'approved' && isLive(s, now)
            return (
              <Ticket as="li" key={i} venue={s.venue} live={live} off={e.status === 'cancelled' || isOver(s, now)} stub={<StubTime label="Starts" time={formatTime(s.start)} />}>
                <h2>{s.venue}</h2>
                <p className="ticket-title">{s.label || formatDate(s.date)}</p>
                <p>{s.label && `${formatDate(s.date)}, `}{formatTime(s.start)} to {formatTime(s.end)}{live && <> <b className="onair">On now</b></>}{sessions.length > 1 && e.status === 'approved' && isOver(s, now) && ', finished'}</p>
              </Ticket>
            )
          })}
        </ul>
        <p className="about">{e.about}</p>
        <dl>
          <div><dt>Organised by</dt><dd>{e.organiser}<br />{d.full}</dd></div>
          <div><dt>Who can attend</dt><dd>{e.audience === 'This department only' ? `${d.name} students only` : e.audience}</dd></div>
          {e.speaker && <div><dt>Speaker</dt><dd>{e.speaker}</dd></div>}
        </dl>
        {e.status === 'approved' && !allOver(e, now) && (
          <div className="actions">
            <button className="btn" onClick={addToCalendar}>Add to calendar</button>
            <button className="btn quiet" onClick={share}>Share event</button>
            <span role="status">{shared}</span>
          </div>
        )}
        {e.sample && <p className="hint">This is a sample event for the demo.</p>}
      </div>
    </article>
  )
}
