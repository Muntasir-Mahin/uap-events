import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run preview` sends the same headers as the real site, so problems show up before publishing.
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
// The picture and address shown when someone shares the link in WhatsApp or Messenger.
// Both need the full address of the site, which Vercel gives during its build.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
const shareTags = {
  name: 'share-tags',
  transformIndexHtml: () => (site ? [['og:url', `${site}/`], ['og:image', `${site}/share.jpg`], ['og:image:width', '1200'], ['og:image:height', '630']] : [])
    .map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' })),
}
// Browsers show nothing until the stylesheet has arrived, not even the loading sign in index.html.
// Ours is small, so it goes inside the page and there is no extra file to wait for.
const styleInside = {
  name: 'style-inside',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) => html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)">/, (_, file) => {
      const { source } = bundle[file]
      delete bundle[file]
      return `<style>${source}</style>`
    }),
  },
}
export default defineConfig({
  plugins: [react(), shareTags, styleInside],
  preview: { headers: Object.fromEntries(headers[0].headers.map((h) => [h.key, h.value])) },
})
