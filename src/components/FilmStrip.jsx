import { useState } from 'react'
import { listPhotos } from '../lib/store'
import { useStore } from '../lib/hooks'
import ideathon from '../assets/film-ideathon.jpg'
import track from '../assets/film-track.jpg'
import aniruddha from '../assets/film-aniruddha.jpg'
import clubFair from '../assets/film-clubfair.jpg'
import idea from '../assets/film-idea.jpg'
import exhibition from '../assets/film-exhibition.jpg'
import movie from '../assets/film-movie.jpg'
import stalls from '../assets/film-stalls.jpg'

// These come with the site. Photos that admins add go in front of them.
const OURS = [
  { url: ideathon, caption: 'Prize giving at Ideathon 4.0', alt: 'Winners, organisers and teachers on the auditorium stage with four large prize cheques' },
  { url: track, caption: 'The 1.5 km world record challenge at NRCS 2026', alt: 'Students around the huge line track of the National Robotics Challenge and Showcase, laid across the plaza floor' },
  { url: aniruddha, caption: 'অনিরুদ্ধ, part two, by the Cultural Club', alt: 'Performers and organisers in saris and panjabis together on stage' },
  { url: clubFair, caption: 'Model bridges and towers at the Civil Engineering club fair', alt: 'A crowd around tables of small model towers and bridges in the plaza' },
  { url: idea, caption: 'The champions of IDEA Season 5.0', alt: 'The winning team and teachers on stage holding the champion’s cheque' },
  { url: exhibition, caption: 'Photo exhibition by the UAP Film and Photography Club', alt: 'Visitors pointing at framed black and white portraits' },
  { url: movie, caption: 'Spider-Man at the UAP Film and Photography Club’s movie show', alt: 'A person in a Spider-Man costume speaking on stage beside a film on the big screen' },
  { url: stalls, caption: 'Stalls at an ECDC event in the plaza', alt: 'Students crowded around tables of jewellery and crafts in the plaza' },
].map((p) => ({ ...p, id: p.url }))

export default function FilmStrip() {
  const { data: added = [] } = useStore(listPhotos)
  const [paused, setPaused] = useState(false)
  const photos = [...added, ...OURS]
  // One half of the film must be wider than any screen, so that the loop has no gap.
  const half = Array.from({ length: Math.ceil(12 / photos.length) }, () => photos).flat()
  const frame = (p, i, hidden) => (
    <li key={`${i}-${p.id}`} aria-hidden={hidden || undefined} className={hidden ? 'copy' : undefined}>
      <img src={p.url} alt={hidden ? '' : p.alt || p.caption || 'Event at UAP'} loading="lazy" decoding="async" />
      {p.caption && <span>{p.caption}</span>}
    </li>
  )
  return (
    <section className="film" aria-labelledby="film">
      <div className="film-head">
        <h2 id="film">Moments from our events</h2>
        <button className="link" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button>
      </div>
      <div className="film-window">
        <ul className={paused ? 'reel paused' : 'reel'} style={{ '--time': `${half.length * 6}s` }}>
          {half.map((p, i) => frame(p, i, i >= photos.length))}
          {half.map((p, i) => frame(p, i + half.length, true))}
        </ul>
      </div>
    </section>
  )
}
