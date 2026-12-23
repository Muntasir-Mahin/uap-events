import { createContext, useContext, useEffect, useState } from 'react'
import { onChange } from './changes'
import { campusNow } from './events'

// The last answer to each list, so a page someone comes back to shows at once while it loads again.
const kept = new Map()
export const recall = (load) => kept.get(load)

// Load from the store and reload whenever anything changes, including in another tab.
// `known` gives what we already have, if anything, to show during the first load.
export function useStore(load, key = '', known = () => recall(load)) {
  const start = () => { const data = known(); return data === undefined ? { loading: true } : { data, key } }
  const [state, setState] = useState(start)
  useEffect(() => {
    let live = true
    const run = () => load().then(
      (data) => { if (!key) kept.set(load, data); if (live) setState({ data, key }) },
      (error) => live && setState((s) => ({ data: s.key === key ? s.data : undefined, error, key })),
    )
    run()
    const stop = onChange(run)
    return () => { live = false; stop() }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return state.key === key ? state : start()
}

// The address of a picked file, or of one that is already online.
export function useObjectUrl(blob) {
  const [url, setUrl] = useState(blob instanceof Blob ? null : blob?.url ?? null)
  useEffect(() => {
    if (!(blob instanceof Blob)) { setUrl(blob?.url ?? null); return }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob instanceof Blob ? blob : blob?.url]) // eslint-disable-line react-hooks/exhaustive-deps
  return url
}

const Clock = createContext(null)
export const useClock = () => useContext(Clock)
export function ClockProvider({ children }) {
  const [real, setReal] = useState(campusNow)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    const t = setInterval(() => setReal(campusNow()), 10_000)
    return () => clearInterval(t)
  }, [])
  const now = preview ? { ...real, time: preview } : real
  return <Clock.Provider value={{ now, preview, setPreview }}>{children}</Clock.Provider>
}

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | UAP Events` : 'UAP Events' }, [title])
}
