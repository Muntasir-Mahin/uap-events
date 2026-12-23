import { useId, useRef, useState } from 'react'
import { ACROSS, AUDIENCES, DEPARTMENTS, MAX_SESSIONS, VENUES, audiencesFor, campusNow, findClashes, formatDate, formatTime, sessionsOf, validate } from '../lib/events'
import { listPublic } from '../lib/store'
import { useObjectUrl, useStore } from '../lib/hooks'

const EMPTY = { title: '', dept: '', organiser: '', about: '', speaker: '', audience: AUDIENCES[0], poster: null, proof: null, contactName: '', contactEmail: '', faculty: '' }

// Shorter words for the half-width box; the full ones are what gets saved
const SHORT = { 'Everyone at UAP': 'All of UAP', 'This department only': 'This department', 'Open to the public': 'Public' }

const SLOT = { label: '', venue: '', date: '', start: '', end: '' }

// A titled group of fields. Not a <fieldset>: Safari draws its title across the top edge of the box.
function Box({ title, className = '', children }) {
  const id = useId()
  return <div className={`box ${className}`} role="group" aria-labelledby={id}><h2 id={id}>{title}</h2>{children}</div>
}

function Field({ label, error, className = '', children }) {
  const id = useId()
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : undefined })}
      {error && <p className="error" id={`${id}-e`}>{error}</p>}
    </div>
  )
}

// A tall box that sits beside two ordinary fields
function FileField({ label, hint, error, file, accept, onFile }) {
  const url = useObjectUrl(file?.type?.startsWith('image/') ? file : null)
  return (
    <Field label={label} error={error} className="tall">
      {(p) => (
        <div className="pick">
          {file
            ? url ? <img src={url} alt="" /> : <span className="pdf">{file.type === 'application/pdf' ? 'PDF' : 'Photo'}</span>
            : <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>}
          <p id={`${p.id}-f`}><b>{file ? file.name ?? 'Current file' : 'Choose file'}</b><span>{file ? 'Change file' : hint}</span></p>
          {/* The input lies over the whole box, so a tap or a dropped file lands on it anywhere */}
          <input {...p} aria-describedby={[`${p.id}-f`, p['aria-describedby']].filter(Boolean).join(' ')} type="file" accept={accept} onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
        </div>
      )}
    </Field>
  )
}

export default function EventForm({ initial, action, doing = 'Sending', onSave }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...initial, sessions: (initial ? sessionsOf(initial) : [SLOT]).map((s) => ({ ...s, key: crypto.randomUUID() })) }))
  const [errors, setErrors] = useState({})
  const [state, setState] = useState({})
  const ref = useRef(null)
  const { data: published = [] } = useStore(listPublic)
  const clashes = findClashes(form, published)

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors(({ [key]: _, ...rest }) => rest)
  }
  const setSessions = (change) => {
    setForm((f) => ({ ...f, sessions: change(f.sessions) }))
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !/^s\d/.test(k))))
  }
  const slot = (i, key, label, type) => (
    <Field label={label} error={errors[`s${i}.${key}`]}>
      {(p) => {
        const props = { ...p, value: form.sessions[i][key], onChange: (e) => { const { value } = e.target; setSessions((list) => list.map((s, n) => (n === i ? { ...s, [key]: value } : s))) } }
        return key === 'venue'
          ? <select {...props}><option value="" disabled>Choose</option>{VENUES.map((v) => <option key={v}>{v}</option>)}</select>
          : <input {...props} type={type} min={type === 'date' ? campusNow().date : undefined} maxLength={type === 'text' ? 60 : undefined} />
      }}
    </Field>
  )
  const several = form.sessions.length > 1
  const bind = (key) => (p) => ({ ...p, value: form[key] ?? '', onChange: (e) => set(key, e.target.value) })
  const text = (key, label, extra) => <Field label={label} error={errors[key]}>{(p) => <input {...bind(key)(p)} {...extra} />}</Field>
  const choose = (key, label, options) => (
    <Field label={label} error={errors[key]}>
      {(p) => <select {...bind(key)(p)}><option value="" disabled>Choose</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
    </Field>
  )

  async function save(e) {
    e.preventDefault()
    const found = validate(form, campusNow(), initial ? sessionsOf(initial) : [])
    setErrors(found)
    if (Object.keys(found).length) {
      setState({ error: 'Some details need fixing. They are marked in red.' })
      requestAnimationFrame(() => ref.current.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    setState({ busy: true })
    try { await onSave(form) } catch (err) { setState({ error: `Not saved. ${err.message}` }) }
  }

  return (
    <form className="form" ref={ref} onSubmit={save} noValidate>
      <div className="form-cols">
        <Box title="The event" className="form-event">
          {text('title', 'Event name')}
          <div className="two">
            <Field label="Who is it from?" error={errors.dept}>
              {(p) => (
                <select {...bind('dept')(p)} onChange={(e) => { set('dept', e.target.value); if (!audiencesFor(e.target.value).includes(form.audience)) set('audience', AUDIENCES[0]) }}>
                  <option value="" disabled>Choose</option>
                  {[['Central clubs, ceremonies, conferences', ACROSS], ['One department', DEPARTMENTS]].map(([label, list]) => <optgroup key={label} label={label}>{list.map((d) => <option key={d.id} value={d.id}>{d.full}</option>)}</optgroup>)}
                </select>
              )}
            </Field>
            {text('organiser', 'Club or office')}
          </div>
          <Field label="What will happen" error={errors.about}>{(p) => <textarea rows="3" {...bind('about')(p)} />}</Field>
          <div className="two beside">
            {choose('audience', 'Who can attend', audiencesFor(form.dept).map((a) => [a, SHORT[a]]))}
            {text('speaker', 'Speaker (optional)')}
            <FileField label="Event poster" hint="JPG, PNG or WebP. Tall 3:4 fits best." accept="image/jpeg,image/png,image/webp" file={form.poster} error={errors.poster} onFile={(f) => set('poster', f)} />
          </div>
        </Box>

        <div className="form-side">
          <Box title="Time and place">
            {form.sessions.map((s, i) => (
              <div className={several ? 'session many' : 'session'} key={s.key} role={several ? 'group' : undefined} aria-label={several ? `Session ${i + 1}` : undefined}>
                {several && (
                  <div className="session-head"><h3>Session {i + 1}</h3><button type="button" className="link" aria-label={`Remove session ${i + 1}`} onClick={() => setSessions((list) => list.filter((x) => x.key !== s.key))}>Remove</button></div>
                )}
                {several && slot(i, 'label', 'What happens in it (optional)', 'text')}
                <div className="two">
                  {slot(i, 'venue', 'Place')}
                  {slot(i, 'date', 'Date', 'date')}
                  {slot(i, 'start', 'Starts', 'time')}
                  {slot(i, 'end', 'Ends', 'time')}
                </div>
              </div>
            ))}
            {form.sessions.length < MAX_SESSIONS && (
              <div className="more">
                <p className="hint">Another day or place?</p>
                <button type="button" className="link" onClick={() => setSessions((list) => [...list, { ...SLOT, date: list.at(-1).date, key: crypto.randomUUID() }])}>Add a session</button>
              </div>
            )}
            <div role="status">
              {clashes.map((c) => <p className="warn" key={c.id + c.venue + c.date + c.start}>{c.title} is already in the {c.venue.toLowerCase()} on {formatDate(c.date)}, {formatTime(c.start)} to {formatTime(c.end)}. Check your booking.</p>)}
            </div>
          </Box>

          <Box title="Only admins see this">
            <div className="two beside">
              {text('faculty', 'Faculty contact', { placeholder: 'Name, dept.' })}
              {text('contactName', 'Your name', { autoComplete: 'name' })}
              <FileField label="Proof of approval" hint="Signed letter or room booking. Photo, or PDF up to 5 MB." accept="image/jpeg,image/png,image/webp,application/pdf" file={form.proof} error={errors.proof} onFile={(f) => set('proof', f)} />
            </div>
            {text('contactEmail', 'Your email', { type: 'email', autoComplete: 'email' })}
          </Box>

          <div className="actions">
            <button className="btn" disabled={state.busy} aria-busy={state.busy}>{state.busy ? doing : action}</button>
            {state.busy && <p className="hint" role="status">Files can take a moment. Keep this page open.</p>}
            {state.error && <p className="error" role="alert">{state.error}</p>}
          </div>
        </div>
      </div>
    </form>
  )
}
