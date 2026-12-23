import { useState } from 'react'
import { addPhoto, listPhotos, removePhoto } from '../lib/store'
import { useStore } from '../lib/hooks'
import Loading, { Photo } from './Loading'

// Admins choose the photos in the film strip on the home page.
export default function PhotoDesk() {
  const { data: photos = [], error, loading } = useStore(listPhotos)
  const [state, setState] = useState({})

  async function add(e) {
    e.preventDefault()
    const form = e.target
    const files = [...form.files.files]
    const caption = form.caption.value.trim()
    let done = 0
    try {
      for (const file of files) {
        setState({ busy: `Adding ${done + 1} of ${files.length}` })
        await addPhoto(file, caption)
        done++
      }
      form.reset()
      setState({ message: done === 1 ? 'Photo added.' : `${done} photos added.` })
    } catch (err) { setState({ error: `${done ? `${done} added, then one failed. ` : ''}${err.message}` }) }
  }
  async function remove(p) {
    if (!confirm('Remove this photo from the site? This cannot be undone.')) return
    setState({ removing: p.id })
    try { await removePhoto(p); setState({ message: 'Photo removed.' }) } catch (err) { setState({ error: err.message }) }
  }

  return (
    <div className="review">
      <h2>Event photos</h2>
      <p className="lead">These roll across the home page. New ones go in front of the photos that come with the site.</p>
      <form className="photo-form" onSubmit={add}>
        <div className="field">
          <label htmlFor="files">Photos</label>
          <p className="hint" id="files-h">You can choose several. Wide photos fit best. Only use photos you may share, as everyone can see them.</p>
          <div className="file"><input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple required aria-describedby="files-h" /></div>
        </div>
        <div className="field"><label htmlFor="caption">Caption (optional)</label><input id="caption" name="caption" maxLength={80} /></div>
        <div className="actions"><button className="btn" disabled={!!state.busy} aria-busy={!!state.busy}>{state.busy || 'Add photos'}</button></div>
        <p role="status">{state.message}</p>
        {(state.error || error) && <p className="error" role="alert">{state.error || error.message}</p>}
      </form>
      {loading && <Loading>Loading the photos</Loading>}
      <ul className="photo-list">
        {photos.map((p) => (
          <li key={p.id}><Photo src={p.url} alt={p.caption || 'Event photo'} loading="lazy" /><span>{p.caption}</span><button className="link" disabled={!!state.removing} onClick={() => remove(p)} aria-label={`Remove ${p.caption || 'photo'}`}>{state.removing === p.id ? 'Removing' : 'Remove'}</button></li>
        ))}
      </ul>
    </div>
  )
}
