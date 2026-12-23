import { useObjectUrl } from '../lib/hooks'
import { Photo } from './Loading'
import { SAMPLE_POSTERS } from './samplePosters'

// Pass alt="" where the event name is already written beside the poster.
export default function Poster({ event, alt = `Poster for ${event.title}` }) {
  const url = useObjectUrl(event.poster)
  const art = !event.poster && SAMPLE_POSTERS[event.id]
  return (
    <span className={art ? 'poster' : 'poster upload'}>
      {art ? <svg viewBox="0 0 300 400" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined}>{art}</svg> : url && <Photo key={url} src={url} alt={alt} />}
    </span>
  )
}
