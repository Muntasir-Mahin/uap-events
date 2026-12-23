import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { getByToken, isDemo, resubmit } from '../lib/store'
import { useStore, useTitle } from '../lib/hooks'
import { PageLoading } from '../components/Loading'
import Sessions from '../components/Sessions'
import EventForm from '../components/EventForm'

const TEXT = {
  pending: ['Waiting for review', 'An admin will check your poster and proof. Come back to this page to see the decision.'],
  approved: ['Published', 'Students can now see your event.'],
  changes: ['Changes needed', 'Read the note, fix the details below and send it again.'],
  rejected: ['Not approved', 'Your event was not published.'],
  cancelled: ['Cancelled', 'Students see this event marked as cancelled.'],
}

export default function Track() {
  const { token } = useParams()
  const { data: e, error, loading } = useStore(() => getByToken(token), token)
  const [copied, setCopied] = useState('')
  useTitle('Your request')
  if (loading) return <PageLoading>Loading your request</PageLoading>
  if (error && !e) return <div className="page"><h1>Your request could not load</h1><p>{error.message}</p></div>
  if (!e) return <div className="page"><h1>Request not found</h1><p>Check that you copied the whole link.{isDemo && ' In this demo, it only works in the browser you used to submit.'}</p></div>
  const [status, help] = TEXT[e.status]
  const copy = () => navigator.clipboard.writeText(location.href).then(() => setCopied('Link copied'), () => setCopied('Copy the link from the address bar.'))
  return (
    <div className="page">
      <h1>{e.title}</h1>
      <Sessions event={e} />
      <div className={`verdict ${e.status}`} role="status">
        <h2>{status}</h2>
        <p>{help}</p>
        {e.note && <blockquote><b>Note from the admin</b>{e.note}</blockquote>}
        {e.status === 'approved' && <Link to={`/event/${e.id}`}>See the event page</Link>}
      </div>
      <div className="keep">
        <p>Keep this private link. It is the only way back to your request.</p>
        <button className="btn quiet" onClick={copy}>Copy private link</button> <span role="status">{copied}</span>
      </div>
      {e.status === 'changes' && <EventForm initial={e} action="Send again" onSave={(form) => resubmit(token, form)} />}
    </div>
  )
}
