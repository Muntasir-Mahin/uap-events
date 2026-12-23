import { useState } from 'react'

// A short row of seats that light up in turn. Its styles are in index.html, which shows the same
// row before the rest of the site has arrived. It stays hidden for a moment, so quick loads don't flash.
export const Seats = () => <span aria-hidden="true"><i /><i /><i /><i /><i /></span>

export default function Loading({ children }) {
  return (
    <div className="loading" role="status">
      <Seats />
      <p>{children}</p>
      <p className="late">Still loading. Check your connection, then reload the page.</p>
    </div>
  )
}

export const PageLoading = ({ children }) => <div className="page wait"><Loading>{children}</Loading></div>

// A picture with a soft moving placeholder until it arrives.
export function Photo(props) {
  const [ready, setReady] = useState(false)
  const done = () => setReady(true)
  return <img {...props} className={ready ? undefined : 'waiting'} onLoad={done} onError={done} />
}
