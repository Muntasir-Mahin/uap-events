// Tells every open page, in this and other tabs, to load its data again.
const bus = new EventTarget()
const channel = new BroadcastChannel('uap-events')
const here = () => bus.dispatchEvent(new Event('change'))
channel.onmessage = here
export const changed = () => { here(); channel.postMessage(1) }
export const refresh = here
export function onChange(fn) {
  bus.addEventListener('change', fn)
  return () => bus.removeEventListener('change', fn)
}
