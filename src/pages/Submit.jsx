import { useNavigate } from 'react-router'
import { submit } from '../lib/store'
import { useTitle } from '../lib/hooks'
import EventForm from '../components/EventForm'

export default function Submit() {
  useTitle('Submit an event')
  const go = useNavigate()
  return (
    <div className="page">
      <h1>Submit an event</h1>
      <p className="lead">An admin checks every event before students see it. You will get a private link to follow your request.</p>
      <EventForm action="Send for review" onSave={async (form) => go(`/request/${await submit(form)}`)} />
    </div>
  )
}
