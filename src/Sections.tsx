import { districts, faqs, process, services } from './content'
import { Icon } from './Icons'
import ContactSection from './ContactSection'

export function CorporateSections() {
  return <>
    <section className="about-section" id="kurumsal" aria-labelledby="about-title">
      <div className="section-shell about-grid">
        <div data-reveal>
          <span className="section-symbol"><Icon name="building" /></span>
          <p className="section-kicker">ERSOYLAR MOBİL YÜK ASANSÖRÜ</p>
          <h2 id="about-title">İşin odağında<br />yükünüz var.</h2>
          <p className="lead-copy">Doğru erişim noktası, uygun yaklaşım alanı ve net bir aktarım planı.</p>
          <p>Sancaktepe ve çevresinden İstanbul Anadolu Yakası’na uzanan hizmet bölgemizde, mobil yük asansörü ihtiyacınızı işin koşullarıyla birlikte değerlendiriyoruz.</p>
        </div>
        <aside className="focus-panel" data-reveal>
          <p className="section-kicker">İŞ ÖNCESİNDE</p>
          <h3>Önce ayrıntıları<br />netleştirelim.</h3>
          <dl><div><dt>Yük</dt><dd>Türü, boyutu ve tahmini ağırlığı</dd></div><div><dt>Aktarım</dt><dd>Alınacağı kat ve bırakılacağı seviye</dd></div><div><dt>Alan</dt><dd>Araç yaklaşımı ve cephe erişimi</dd></div></dl>
        </aside>
      </div>
    </section>

    <section className="services-section" id="hizmetler" aria-labelledby="services-title">
      <div className="section-shell">
        <div className="section-heading" data-reveal><div><span className="section-symbol"><Icon name="box" /></span><p className="section-kicker">HİZMETİMİZ</p><h2 id="services-title">Mobil yük asansörü<br />hizmetimiz.</h2></div><p>Yükün özellikleri, bulunduğu kat ve erişim koşulları. Her işin planını bu ayrıntılar belirler.</p></div>
        <div className="service-grid">{services.map((service, index) => <article className="service-card" key={service.title} data-reveal data-reveal-delay={index * 0.08}><span className="service-detail">{service.detail}</span><h3>{service.title}</h3><p>{service.text}</p></article>)}</div>
      </div>
    </section>

    <section className="process-section" id="surec" aria-labelledby="process-title">
      <div className="section-shell process-grid">
        <div className="process-heading" data-reveal><span className="section-symbol"><Icon name="process" /></span><p className="section-kicker">İLK GÖRÜŞMEDEN SON AKTARIMA</p><h2 id="process-title">Mobil yük asansörü<br />nasıl çalışır?</h2><p>İhtiyaç, erişim, planlama ve aktarım. Çalışmanın her aşaması, işin koşullarıyla birlikte ele alınır.</p></div>
        <div className="process-list">{process.map((step) => <article className="process-step" key={step.title} data-reveal><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
      </div>
    </section>

    <section className="area-section" id="hizmet-bolgesi" aria-labelledby="area-title">
      <div className="section-shell area-grid">
        <div data-reveal><p className="section-kicker">HİZMET BÖLGEMİZ</p><h2 id="area-title">Anadolu Yakası’nda<br />mobil yük asansörü.</h2><p className="lead-copy">Sancaktepe ve çevresi ile İstanbul Anadolu Yakası’ndaki mobil yük asansörü ihtiyaçlarınız için.</p><p>{`${districts.slice(0, -1).join(', ')} ve ${districts.at(-1)} için konumunuzu paylaşın.`}</p><p>Çalışma konumuna, yükün özelliklerine ve araç erişimine göre birlikte planlama.</p></div>
        <div className="area-panel" data-reveal><Icon name="pin" /><p>İSTANBUL</p><h3>Anadolu Yakası</h3><span>Sancaktepe ve çevresi</span></div>
      </div>
    </section>

    <section className="faq-section" id="sss" aria-labelledby="faq-title"><div className="section-shell faq-grid"><div data-reveal><span className="section-symbol"><Icon name="help" /></span><p className="section-kicker">SIK SORULANLAR</p><h2 id="faq-title">Başlamadan önce.</h2><p>Mobil yük asansörü hizmeti ve çalışma koşulları hakkında merak edilenler.</p></div><div className="faq-list">{faqs.map((faq) => <details key={faq.question} className="faq-item" data-reveal><summary>{faq.question}<Icon name="plus" /></summary><p>{faq.answer}</p></details>)}</div></div></section>
    <ContactSection />
  </>
}

