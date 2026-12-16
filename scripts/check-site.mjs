import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html = await readFile('dist/index.html', 'utf8')
assert.equal((html.match(/<h1\b/g) ?? []).length, 1, 'A single H1 is present in the HTTP document')
for (const id of ['anasayfa', 'kurumsal', 'hizmetler', 'surec', 'hizmet-bolgesi', 'sss', 'iletisim']) assert.ok(html.includes(`id="${id}"`), `Prerendered section ${id}`)
assert.ok(html.includes('tel:+905455764050'), 'Telephone points to the supplied number')
assert.ok(html.includes('https://wa.me/905455764050?text='), 'WhatsApp points to the supplied number')
assert.ok(html.includes('Mehmet Ersoy'), 'Contact name is in static HTML')
assert.equal((html.match(/href="tel:/g) ?? []).length, 1, 'Only one telephone link')
assert.equal((html.match(/href="https:\/\/wa.me\//g) ?? []).length, 1, 'Only one WhatsApp link')
const contactSection = html.match(/<section[^>]*id="iletisim"[^>]*>.*?<\/section>/s)?.[0] ?? ''
assert.ok(contactSection.includes('tel:+905455764050') && contactSection.includes('https://wa.me/905455764050'), 'Both contact methods belong to the contact section')
const outsideContact = html.replace(contactSection, '').split('</head>')[1]
assert.ok(!outsideContact.includes('href="tel:') && !outsideContact.includes('href="https://wa.me/'), 'No contact links in navbar, hero, stories or footer')
assert.ok(!outsideContact.includes('0545 576 40 50'), 'No visible phone number outside contact')
assert.ok(!html.includes('floating-whatsapp'), 'No floating WhatsApp CTA')
for (const removed of ['Akışı izle', 'Genel görünüm', 'Hareketi izlemek için kaydır', 'progress-number', 'KAYDIRMA ÖNİZLEMESİ']) assert.ok(!html.includes(removed), `Prototype control removed: ${removed}`)
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))
for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(match[1]), `Anchor target exists: ${match[1]}`)
const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])
assert.equal(schema.telephone, '+905455764050')
assert.equal(schema.contactPoint.name, 'Mehmet Ersoy')
assert.ok(!('email' in schema), 'No invented email')
assert.ok(!('address' in schema), 'No invented street address')
assert.ok(html.includes('rel="canonical"'))
assert.ok((await readFile('dist/robots.txt', 'utf8')).includes('/sitemap.xml'))
assert.ok((await readFile('dist/sitemap.xml', 'utf8')).includes('<loc>https://ersoylar-mobil-asansor-sahne.largeislet64.chatgpt.site/</loc>'))
console.log('PASS: prerendered content, 1 H1, valid navigation anchors, supplied contact data, no prototype controls and consistent SEO files.')
