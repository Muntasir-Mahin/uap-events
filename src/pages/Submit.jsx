import { useNavigate } from 'react-router'
import { submit } from '../lib/store'
import { useTitle } from '../lib/hooks'
import EventForm from '../components/EventForm'

export default function Submit() {
  useTitle('Submit an event')
  const go = useNavigate()
  return (
    <div className="page submit">
      <h1>Submit an event</h1>
      <p className="lead">An admin checks every event before students see it.</p>
      <EventForm action="Send for review" onSave={async (form) => go(`/request/${await submit(form)}`)} />
    </div>
  )
}
