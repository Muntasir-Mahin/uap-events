import { useId, useRef, useState } from 'react'
import { ACROSS, AUDIENCES, DEPARTMENTS, MAX_SESSIONS, VENUES, audiencesFor, campusNow, findClashes, formatDate, formatTime, sessionsOf, validate } from '../lib/events'
import { listPublic } from '../lib/store'
import { useObjectUrl, useStore } from '../lib/hooks'

const EMPTY = { title: '', dept: '', organiser: '', about: '', speaker: '', audience: AUDIENCES[0], poster: null, proof: null, contactName: '', contactEmail: '', faculty: '' }

const SLOT = { label: '', venue: '', date: '', start: '', end: '' }

function Field({ label, hint, error, children }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-h`}>{hint}</p>}
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined })}
      {error && <p className="error" id={`${id}-e`}>{error}</p>}
    </div>
  )
}

function FileField({ label, hint, error, file, accept, onFile }) {
  const url = useObjectUrl(file?.type?.startsWith('image/') ? file : null)
  return (
    <Field label={label} hint={hint} error={error}>
      {(p) => (
        <div className="file">
          {file && <div className="file-picked">{url ? <img src={url} alt="" /> : <span className="pdf">{file.type === 'application/pdf' ? 'PDF' : 'Photo'}</span>}<span>{file.name ?? 'Current file'}</span></div>}
          <input {...p} type="file" accept={accept} onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
        </div>
      )}
    </Field>
  )
}

export default function EventForm({ initial, action, onSave }) {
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
  const text = (key, label, hint, extra) => <Field label={label} hint={hint} error={errors[key]}>{(p) => <input {...bind(key)(p)} {...extra} />}</Field>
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
      <fieldset>
        <legend>The event</legend>
        {text('title', 'Event name')}
        <div className="two">
          <Field label="Who is the event from?" error={errors.dept}>
            {(p) => (
              <select {...bind('dept')(p)} onChange={(e) => { set('dept', e.target.value); if (!audiencesFor(e.target.value).includes(form.audience)) set('audience', AUDIENCES[0]) }}>
                <option value="" disabled>Choose</option>
                {[['Central clubs, ceremonies, conferences', ACROSS], ['One department', DEPARTMENTS]].map(([label, list]) => <optgroup key={label} label={label}>{list.map((d) => <option key={d.id} value={d.id}>{d.full}</option>)}</optgroup>)}
              </select>
            )}
          </Field>
          {text('organiser', 'Club, office or team')}
        </div>
        <Field label="What will happen" error={errors.about}>{(p) => <textarea rows="4" {...bind('about')(p)} />}</Field>
        <div className="two">
          {text('speaker', 'Speaker (optional)')}
          {choose('audience', 'Who can attend', audiencesFor(form.dept).map((a) => [a, a]))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Time and place</legend>
        {form.sessions.map((s, i) => (
          <div className={several ? 'session many' : 'session'} key={s.key} role={several ? 'group' : undefined} aria-label={several ? `Session ${i + 1}` : undefined}>
            {several && (
              <div className="session-head"><h3>Session {i + 1}</h3><button type="button" className="link" aria-label={`Remove session ${i + 1}`} onClick={() => setSessions((list) => list.filter((x) => x.key !== s.key))}>Remove</button></div>
            )}
            {several && slot(i, 'label', 'What happens in this session (optional)', 'text')}
            <div className="two">
              {slot(i, 'venue', 'Place')}
              {slot(i, 'date', 'Date', 'date')}
              {slot(i, 'start', 'Starts', 'time')}
              {slot(i, 'end', 'Ends', 'time')}
            </div>
          </div>
        ))}
        {form.sessions.length < MAX_SESSIONS && (
          <div>
            <p className="hint">Does the event move to another place, or run on another day? Add a session for each one.</p>
            <button type="button" className="btn quiet" onClick={() => setSessions((list) => [...list, { ...SLOT, date: list.at(-1).date, key: crypto.randomUUID() }])}>Add another session</button>
          </div>
        )}
        <div role="status">
          {clashes.map((c) => <p className="warn" key={c.id + c.venue + c.date + c.start}>{c.title} is already in the {c.venue.toLowerCase()} on {formatDate(c.date)}, {formatTime(c.start)} to {formatTime(c.end)}. Check your booking.</p>)}
        </div>
      </fieldset>

      <fieldset>
        <legend>Poster and proof</legend>
        <div className="two">
          <FileField label="Event poster" hint="Students will see this. JPG, PNG or WebP. A tall 3:4 shape fits the board best." accept="image/jpeg,image/png,image/webp" file={form.poster} error={errors.poster} onFile={(f) => set('poster', f)} />
          <FileField label="Proof of approval" hint="Only admins see this. A signed letter or room booking. Photo, or PDF up to 5 MB." accept="image/jpeg,image/png,image/webp,application/pdf" file={form.proof} error={errors.proof} onFile={(f) => set('proof', f)} />
        </div>
        {text('faculty', 'Faculty member who can confirm this', 'Name and department. Only admins see this.')}
      </fieldset>

      <fieldset>
        <legend>Your details</legend>
        <p className="hint">Only admins see these. They will use them if they have a question.</p>
        <div className="two">
          {text('contactName', 'Your name', null, { autoComplete: 'name' })}
          {text('contactEmail', 'Your email', null, { type: 'email', autoComplete: 'email' })}
        </div>
      </fieldset>

      <div className="actions">
        <button className="btn" disabled={state.busy}>{state.busy ? 'Sending' : action}</button>
        {state.error && <p className="error" role="alert">{state.error}</p>}
      </div>
    </form>
  )
}
