// Make a photo small enough to store. Redrawing it also removes hidden data such as the GPS location.
export async function shrinkImage(file, { side, limit }) {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This image could not be opened. Choose a JPG, PNG or WebP file.') })
  let scale = Math.min(1, side / Math.max(image.width, image.height))
  for (let quality = 0.85; ; quality = Math.max(0.5, quality - 0.1), scale *= 0.85) {
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(image.width * scale))
    c.height = Math.max(1, Math.round(image.height * scale))
    const g = c.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(image, 0, 0, c.width, c.height)
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality))
    if (!blob) throw new Error('This image could not be opened. Choose a smaller one.')
    if (blob.size <= limit) { image.close(); return blob }
  }
}
