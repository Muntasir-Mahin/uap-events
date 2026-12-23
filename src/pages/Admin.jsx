import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { allOver, byTime, canMove, dept, findClashes, formatDate, formatTime, needsReason, sessionsOf } from '../lib/events'
import { adminAccess, decide, edit, hide, isDemo, listAll, proofUrl, remove, signIn, signOut } from '../lib/store'
import { useClock, useStore, useTitle } from '../lib/hooks'
import Loading, { PageLoading, Photo } from '../components/Loading'
import Poster from '../components/Poster'
import Sessions from '../components/Sessions'
import PhotoDesk from '../components/PhotoDesk'
import EventForm from '../components/EventForm'

const TABS = { waiting: ['Waiting', ['pending']], published: ['Published', ['approved', 'cancelled']], returned: ['Sent back', ['changes', 'rejected']], finished: ['Finished', ['approved', 'cancelled', 'changes', 'rejected']] }
const LABEL = { pending: 'Waiting', approved: 'Published', changes: 'Changes asked', rejected: 'Rejected', cancelled: 'Cancelled' }
const DONE = { approved: 'Published. Students can see it now.', changes: 'Sent back with your note.', rejected: 'Rejected. The organiser can see your reason.', cancelled: 'Marked as cancelled for students.', pending: 'Moved back to waiting.' }

function Proof({ file }) {
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  const id = file?.path ?? file
  useEffect(() => {
    let live = true
    setUrl(null); setFailed(false)
    if (file) proofUrl(file).then((u) => live && setUrl(u), () => live && setFailed(true))
    return () => { live = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return <p>The proof could not load. Reload the page to try again.</p>
  if (!file) return <p>No proof was added.</p>
  if (!url) return <Loading>Loading the proof</Loading>
  return (
    <figure className="proof">
      {file.type.startsWith('image/') && <Photo key={url} src={url} alt="Proof sent by the organiser" />}
      <figcaption><a href={url} target="_blank" rel="noreferrer">Open {file.name ?? 'proof'}</a></figcaption>
    </figure>
  )
}

function Review({ event: e, all, onDone }) {
  const [asking, setAsking] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState('') // which button is working
  const clashes = findClashes(e, all)
  const d = dept(e.dept)
  const { now } = useClock()
  const over = allOver(e, now)
  const isPublic = ['approved', 'cancelled'].includes(e.status)

  async function run(name, job, message) {
    setBusy(name); setError('')
    try { await job(); onDone(message) } catch (err) { setError(err.message); setBusy('') }
  }

  async function move(to) {
    if (needsReason(to) && asking !== to) { setAsking(to); setError(''); return }
    await run(to, () => decide(e.id, to, reason), `${e.title}: ${DONE[to]}`)
  }

  if (editing) return (
    <div className="review">
      <button className="link" onClick={() => setEditing(false)}>Stop editing</button>
      <h2>Edit {e.title}</h2>
      <EventForm initial={e} action="Save changes" doing="Saving" onSave={async (f) => { await edit(e.id, f); setEditing(false); onDone(`${f.title}: changes saved.`) }} />
    </div>
  )

  const button = (to, label, quiet) => canMove(e.status, to) && <button className={quiet ? 'btn quiet' : 'btn'} disabled={!!busy} aria-busy={busy === to} onClick={() => move(to)}>{label}</button>
  return (
    <div className="review">
      <Link className="back" to={{ pathname: '/admin', search: location.search }}>All requests</Link>
      <h2>{e.title}</h2>
      <Sessions event={e} />
      {clashes.map((c) => <p className="warn" key={c.id + c.venue + c.date + c.start}>Same time as {c.title}, already published in the {c.venue.toLowerCase()} on {formatDate(c.date)},  {formatTime(c.start)} to {formatTime(c.end)}.</p>)}
      {e.note && <p className="note"><b>Your note:</b> {e.note}</p>}

      <div className="evidence">
        <div><h3>Poster</h3><Poster event={e} /></div>
        <div><h3>Proof</h3><Proof file={e.proof} /></div>
      </div>

      <div className="decide">
        {asking === 'delete' ? (
          <>
            <p><b>Delete {e.title} forever?</b> This removes the event, its poster, its proof and the organiser’s details. It cannot be undone.</p>
            <div className="actions">
              <button className="btn" disabled={!!busy} aria-busy={!!busy} onClick={() => run('delete', () => remove(e.id), `${e.title}: deleted.`)}>Delete forever</button>
              <button className="btn quiet" autoFocus onClick={() => { setAsking(null); setError('') }}>Keep event</button>
            </div>
          </>
        ) : asking ? (
          <>
            <label htmlFor="reason">{asking === 'changes' ? 'What should the organiser change?' : asking === 'rejected' ? 'Why is this rejected?' : 'Why is this cancelled? Students will see this.'}</label>
            <textarea id="reason" rows="3" maxLength={300} autoFocus value={reason} onChange={(ev) => setReason(ev.target.value)} />
            <div className="actions">
              <button className="btn" disabled={!!busy || !reason.trim()} aria-busy={!!busy} onClick={() => move(asking)}>{asking === 'changes' ? 'Send back' : asking === 'rejected' ? 'Reject event' : 'Cancel event'}</button>
              <button className="btn quiet" onClick={() => { setAsking(null); setReason('') }}>Go back</button>
            </div>
          </>
        ) : (
          <div className="actions">
            {e.status === 'pending' && button('approved', clashes.length ? 'Publish anyway' : 'Publish event')}
            {!over && e.status === 'cancelled' && button('approved', 'Publish again')}
            {button('changes', 'Ask for changes', true)}
            {button('rejected', 'Reject', true)}
            {!over && button('cancelled', 'Cancel event', true)}
            {button('pending', 'Review again', true)}
            {['pending', 'approved'].includes(e.status) && <button className="btn quiet" disabled={!!busy} onClick={() => setEditing(true)}>Edit details</button>}
            {over && isPublic && <button className="btn" disabled={!!busy} aria-busy={busy === 'hide'} onClick={() => run('hide', () => hide(e.id, !e.hidden), `${e.title}: ${e.hidden ? 'students can see it again.' : 'hidden from students.'}`)}>{e.hidden ? 'Show to students' : 'Hide from students'}</button>}
            {over && <button className="btn quiet" onClick={() => { setAsking('delete'); setError('') }}>Delete event</button>}
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      <dl>
        <div><dt>From</dt><dd>{d.full}</dd></div>
        <div><dt>Club, office or team</dt><dd>{e.organiser}</dd></div>
        <div><dt>Faculty contact</dt><dd>{e.faculty}</dd></div>
        <div><dt>Sent by</dt><dd>{e.contactName}<br />{e.contactEmail}</dd></div>
        <div><dt>Who can attend</dt><dd>{e.audience}</dd></div>
        {e.speaker && <div><dt>Speaker</dt><dd>{e.speaker}</dd></div>}
      </dl>
      <p className="about">{e.about}</p>
    </div>
  )
}

function SignIn({ denied }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function enter(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const f = new FormData(e.target)
    try { await signIn(f.get('email'), f.get('password')) } catch (err) { setError(err.message); setBusy(false) }
  }
  if (isDemo) return (
    <div className="page">
      <h1>Admin</h1>
      <p className="lead">This demo has no password, so anyone can open the admin panel. The real site will need an admin login.</p>
      <button className="btn" onClick={() => signIn()}>Open demo admin</button>
    </div>
  )
  if (denied) return (
    <div className="page">
      <h1>Not an admin account</h1>
      <p className="lead">You are signed in, but this account cannot manage events. Ask an admin to add you.</p>
      <button className="btn" disabled={busy} aria-busy={busy} onClick={() => { setBusy(true); setError(''); signOut().catch((err) => { setBusy(false); setError(err.message) }) }}>Sign out</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
  return (
    <div className="page">
      <h1>Admin sign in</h1>
      <p className="lead">For people who check events. Organisers do not need an account.</p>
      <form className="form" onSubmit={enter}>
        <div className="box">
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
          <div><button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Signing in' : 'Sign in'}</button>{error && <p className="error" role="alert">{error}</p>}</div>
        </div>
      </form>
    </div>
  )
}

export default function Admin() {
  useTitle('Admin')
  const { data: access, error } = useStore(adminAccess)
  if (access === 'in') return <Desk />
  if (error) return <div className="page"><h1>Admin could not load</h1><p>{error.message}</p></div>
  return access ? <SignIn key={access} denied={access === 'denied'} /> : <PageLoading>Opening the admin panel</PageLoading>
}

function Desk() {
  const { id } = useParams()
  const go = useNavigate()
  const { now } = useClock()
  const [params] = useSearchParams()
  const photos = params.get('tab') === 'photos'
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'waiting'
  const [message, setMessage] = useState('')
  const [leaving, setLeaving] = useState(false)
  const { data: all, error } = useStore(listAll)
  const leave = () => { setLeaving(true); setMessage(''); signOut().catch((err) => { setLeaving(false); setMessage(err.message) }) }

  if (error && !all) return <div className="page"><h1>Requests could not load</h1><p>{error.message}</p></div>
  if (!all) return <PageLoading>Loading the requests</PageLoading>

  const inTab = (key) => all.filter((e) => TABS[key][1].includes(e.status) && (key === 'waiting' || allOver(e, now) === (key === 'finished'))).sort(key === 'finished' ? (a, b) => byTime(b, a) : byTime)
  const list = inTab(tab)
  const open = all.find((e) => e.id === id)
  return (
    <div className={open ? 'admin has-open' : 'admin'}>
      <div className="queue">
        <h1>Events to manage</h1>
        <nav className="tabs" aria-label="Event status">
          {Object.entries(TABS).map(([key, [label]]) => <Link key={key} to={`/admin?tab=${key}`} aria-current={key === tab && !photos ? 'page' : undefined} onClick={() => setMessage('')}>{label} <span>{inTab(key).length}</span></Link>)}
          <Link to="/admin?tab=photos" aria-current={photos ? 'page' : undefined} onClick={() => setMessage('')}>Photos</Link>
        </nav>
        {!photos && !list.length && <p className="nothing">{tab === 'waiting' ? 'Nothing to review. New requests appear here.' : tab === 'finished' ? 'Events move here when they are over. You can then hide or delete them.' : 'No events here.'}</p>}
        <ul>
          {!photos && list.map((e) => (
            <li key={e.id}>
              <Link className="row" to={`/admin/${e.id}?tab=${tab}`} aria-current={e.id === id ? 'true' : undefined} onClick={() => setMessage('')}>
                <Poster event={e} alt="" />
                <span className="row-main"><b>{e.title}</b><span>{formatDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(e.start)}, {e.venue}{sessionsOf(e).length > 1 && `, and ${sessionsOf(e).length - 1} more`}</span>{tab !== 'waiting' && <span>{e.hidden ? 'Hidden from students' : LABEL[e.status]}</span>}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!isDemo && <button className="link" disabled={leaving} onClick={leave}>{leaving ? 'Signing out' : 'Sign out'}</button>}
      </div>
      <div className="panel">
        <p className="toast" role="status">{message}</p>
        {photos ? <PhotoDesk /> : open ? <Review key={open.id + open.status} event={open} all={all} onDone={(m) => { setMessage(m); go(`/admin?tab=${tab}`) }} /> : !message && list.length > 0 && <p className="nothing">Choose an event to see its poster and proof.</p>}
      </div>
    </div>
  )
}
