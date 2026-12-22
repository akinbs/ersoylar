import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

// One source of content for the first HTTP response and the interactive site.
// Canvas loads only after hydration; every corporate section is rendered here.
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  ssr: { noExternal: ['gsap'] },
  appType: 'custom',
  logLevel: 'error',
})
try {
  const { default: App } = await server.ssrLoadModule('/src/App.tsx')
  const { business, districts } = await server.ssrLoadModule('/src/content.ts')
  const markup = renderToString(createElement(App))
  const organizationId = `${business.origin}/#organization`
  const areaServed = [{ '@type': 'Place', name: 'Sancaktepe ve çevresi' }, { '@type': 'Place', name: 'İstanbul Anadolu Yakası' }, ...districts.map((name) => ({ '@type': 'AdministrativeArea', name: `${name}, İstanbul` }))]
  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite', '@id': `${business.origin}/#website`, url: `${business.origin}/`,
        name: business.name, inLanguage: 'tr', publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization', '@id': organizationId, name: business.name,
        url: `${business.origin}/`, logo: `${business.origin}/brand/ersoylar-logo.png`,
        telephone: business.phone,
        description: 'Sancaktepe ve İstanbul Anadolu Yakası’nda mobil yük asansörü hizmeti.',
        areaServed,
        contactPoint: { '@type': 'ContactPoint', name: business.contact, telephone: business.phone, contactType: 'customer service', availableLanguage: 'Turkish' },
      },
      {
        '@type': 'Service', '@id': `${business.origin}/#mobil-yuk-asansoru`,
        name: 'Mobil yük asansörü hizmeti', serviceType: 'Mobil yük asansörü',
        description: 'Balkon veya cephe erişimiyle katlar arası yük aktarımı için mobil yük asansörü hizmeti.',
        url: `${business.origin}/`, provider: { '@id': organizationId }, areaServed,
      },
    ],
  }
  let html = await readFile('dist/index.html', 'utf8')
  if (!html.includes('<div id="root"></div>')) throw new Error('Expected an empty Vite root before prerendering')
  html = html.replace('<div id="root"></div>', `<div id="root">${markup}</div>`)
  html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script></head>`)
  await writeFile('dist/index.html', html)
  await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${business.origin}/sitemap.xml\n`)
  await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${business.origin}/</loc></url></urlset>`)
  console.log('Prerender complete: corporate HTML, contact details, organization and service schema, robots.txt and sitemap.xml.')
} finally {
  await server.close()
}
