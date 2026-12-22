import { business, whatsappUrl } from './content'
import { Icon, WhatsAppIcon } from './Icons'

export default function ContactSection() {
  return <section className="contact-section" id="iletisim" aria-labelledby="contact-title">
    <div className="section-shell contact-grid">
      <div className="contact-copy" data-reveal>
        <p className="section-kicker">İLETİŞİM</p>
        <h2 id="contact-title">İşin ayrıntılarını<br />birlikte konuşalım.</h2>
        <p>Konum, kat ve yük bilgilerini paylaşın. Mobil yük asansörü ihtiyacınızı birlikte değerlendirelim.</p>
      </div>
      <div className="contact-details" data-reveal>
        <div className="contact-person"><strong>{business.contact}</strong><span>ERSOYLAR Mobil Asansör</span></div>
        <a className="contact-phone" href={`tel:${business.phone}`}><Icon name="phone" />{business.phoneDisplay}</a>
        <p className="contact-area">Sancaktepe ve çevresi<br />İstanbul Anadolu Yakası</p>
        <a className="button action-whatsapp" href={whatsappUrl()} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp’tan yazın</a>
      </div>
    </div>
  </section>
}
