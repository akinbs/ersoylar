import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html = await readFile('dist/index.html', 'utf8')
assert.equal((html.match(/<h1\b/g) ?? []).length, 1, 'A single H1 is present in the HTTP document')
for (const id of ['anasayfa', 'kurumsal', 'hizmetler', 'surec', 'hizmet-bolgesi', 'sss', 'iletisim']) assert.ok(html.includes(`id="${id}"`), `Prerendered section ${id}`)
assert.ok(html.includes('tel:+905455764050'), 'Telephone points to the supplied number')
assert.ok(html.includes('https://wa.me/905455764050?text='), 'WhatsApp points to the supplied number')
assert.ok(html.includes('Mehmet Ersoy'), 'Contact name is in static HTML')
const contactSection = html.match(/<section[^>]*id="iletisim"[^>]*>.*?<\/section>/s)?.[0] ?? ''
const header = html.match(/<header[^>]*class="site-header"[^>]*>.*?<\/header>/s)?.[0] ?? ''
const hero = html.match(/<div class="hero-actions">.*?<\/div>/s)?.[0] ?? ''
for (const [name, part] of [['contact section', contactSection], ['sticky header', header], ['hero', hero]]) {
  assert.equal((part.match(/href="tel:\+905455764050"/g) ?? []).length, 1, `One telephone link in the ${name}`)
  assert.equal((part.match(/href="https:\/\/wa.me\/905455764050\?/g) ?? []).length, 1, `One WhatsApp link in the ${name}`)
}
assert.equal((html.match(/href="(?:tel:|https:\/\/wa.me\/)/g) ?? []).length, 6, 'Contact links appear only in the header, hero and contact section')
const keyword = 'mobil yük asansörü'
const text = (value) => value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').toLocaleLowerCase('tr')
for (const [name, pattern] of [['title', /<title>(.*?)<\/title>/s], ['description', /<meta name="description" content="([^"]*)"/], ['H1', /<h1[^>]*>(.*?)<\/h1>/s]]) {
  assert.ok(text(html.match(pattern)?.[1] ?? '').includes(keyword), `${name} targets "${keyword}"`)
}
for (const removed of ['Akışı izle', 'Genel görünüm', 'Hareketi izlemek için kaydır', 'progress-number', 'KAYDIRMA ÖNİZLEMESİ']) assert.ok(!html.includes(removed), `Prototype control removed: ${removed}`)
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))
for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(match[1]), `Anchor target exists: ${match[1]}`)
const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])
const organization = schema['@graph'].find((node) => node['@type'] === 'Organization')
const service = schema['@graph'].find((node) => node['@type'] === 'Service')
assert.equal(organization.telephone, '+905455764050')
assert.equal(organization.contactPoint.name, 'Mehmet Ersoy')
assert.equal(service.serviceType, 'Mobil yük asansörü')
assert.equal(service.provider['@id'], organization['@id'])
assert.ok(!('email' in organization), 'No invented email')
assert.ok(!('address' in organization), 'No invented street address')
const origin = 'https://mobilyukasansoru.com.tr'
assert.ok(html.includes(`rel="canonical" href="${origin}/"`), 'Canonical uses the production domain')
assert.ok(html.includes(`property="og:url" content="${origin}/"`), 'Social URL uses the production domain')
assert.ok(!html.includes('chatgpt.site'), 'No preview domain remains')
assert.ok(!html.includes('noindex'), 'Page is indexable')
assert.equal(organization.url, `${origin}/`)
assert.ok((await readFile('dist/robots.txt', 'utf8')).includes(`${origin}/sitemap.xml`))
assert.ok((await readFile('dist/sitemap.xml', 'utf8')).includes(`<loc>${origin}/</loc>`))
console.log('PASS: prerendered content, 1 H1, valid navigation anchors, supplied contact data, no prototype controls and consistent SEO files.')
