// A theatre ticket: the place and event on the left, the time on the stub.
export default function Ticket({ venue, as: Tag = 'div', live, off, stub, children }) {
  return (
    <Tag className={`ticket ${venue.toLowerCase()}${live ? ' live' : ''}${off ? ' off' : ''}`}>
      <div className="ticket-body">{children}</div>
      <div className="ticket-stub">{stub}</div>
    </Tag>
  )
}

// "9:00 AM" set large, with the small part beneath.
export function StubTime({ label, time, note }) {
  const [clock, half] = time.split('\u00a0')
  return <>{label && <span>{label}</span>}<strong>{clock}</strong><span>{half}{note && `, ${note}`}</span></>
}
