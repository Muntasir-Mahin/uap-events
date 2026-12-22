import { useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { ClockProvider, useClock } from './lib/hooks'
import { formatTime } from './lib/events'
import { isDemo, resetDemo } from './lib/store'
import Footer from './components/Footer'
import Home from './pages/Home'
import EventPage from './pages/EventPage'
import Submit from './pages/Submit'
import Track from './pages/Track'
import Admin from './pages/Admin'

function DemoBar() {
  const { preview, setPreview } = useClock()
  return (
    <aside className="demo" aria-label="Demo controls">
      <p>Demo with sample events. Anything you add stays in this browser.</p>
      <label>
        Show the page at
        <select value={preview} onChange={(e) => setPreview(e.target.value)}>
          <option value="">the real time</option>
          {['08:30', '11:00', '13:00', '15:00', '18:00', '20:00'].map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
        </select>
      </label>
      <button className="link" onClick={() => confirm('Reset the demo? This removes every event you added in this browser.') && resetDemo()}>Reset demo</button>
    </aside>
  )
}

export default function App() {
  const { pathname, hash, key } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash, hash && key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ClockProvider>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site">
        <Link to="/" className="brand">UAP Events</Link>
        <nav aria-label="Main">
          <NavLink className="nav-home" to="/" end>What’s on</NavLink>
          <NavLink to="/admin">Admin</NavLink>
          <NavLink className="btn" to="/submit">Submit<span> an event</span></NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/event/:id" element={<EventPage />} />
          <Route path="/submit" element={<Submit />} />
          <Route path="/request/:token" element={<Track />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/:id" element={<Admin />} />
          <Route path="*" element={<div className="page"><h1>Page not found</h1><p><Link to="/">See what’s on today</Link></p></div>} />
        </Routes>
      </main>
      <Footer />
      {isDemo && <DemoBar />}
    </ClockProvider>
  )
}
