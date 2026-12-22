import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { SceneModel } from './scene/model'
import { isSamePose, sampleJourney } from './scene/journey'
import type { JourneyPose } from './scene/journey'
import { business, navigation, stories, whatsappUrl } from './content'
import { Icon, WhatsAppIcon } from './Icons'
import { CorporateSections } from './Sections'

const SceneCanvas = lazy(() => import('./scene/SceneCanvas'))
if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger)
type StoryPhase = 'intro' | 'loading' | 'descent' | 'arrival'

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div className="scene-unavailable"><Icon name="platform" /><p>3D görünüm şu anda açılamıyor.</p><span>Hizmet ve iletişim bilgilerine sayfadan ulaşabilirsiniz.</span></div> : this.props.children
  }
}

function ScenePlaceholder() {
  return <div className="scene-loading" role="status"><Icon name="platform" /><span>Sahne hazırlanıyor…</span></div>
}

export default function App() {
  const [clientReady, setClientReady] = useState(false)
  const [model, setModel] = useState<SceneModel | null>(null)
  const [story, setStory] = useState<StoryPhase>('intro')
  const [reducedMotion, setReducedMotion] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('anasayfa')
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const canvasLayer = useRef<HTMLDivElement>(null)
  const storyLayer = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const storyRef = useRef<StoryPhase>('intro')
  const modelRef = useRef<SceneModel | null>(null)
  const playhead = useRef({ progress: 0 })
  const onReady = useCallback((next: SceneModel) => setModel(next), [])

  useEffect(() => {
    setClientReady(true)
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActiveSection(entry.target.id)
    }, { rootMargin: '-18% 0px -62% 0px', threshold: 0 })
    for (const id of [...navigation.map((link) => link.id), 'iletisim']) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const close = () => setMenuOpen(false)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { close(); menuButton.current?.focus() } }
    const desktop = window.matchMedia('(min-width: 961px)')
    const resize = () => { if (desktop.matches) close() }
    window.addEventListener('keydown', escape)
    desktop.addEventListener('change', resize)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', escape); desktop.removeEventListener('change', resize) }
  }, [menuOpen])

  useLayoutEffect(() => {
    // Text follows the scroll even while the 3D model is still downloading.
    if (!clientReady || !section.current || !stage.current) return
    playhead.current.progress = 0
    // Set on the layers that use it: on the stage it would restyle every descendant per frame.
    const setIntro = (opacity: number) => {
      intro.current?.style.setProperty('--intro-opacity', String(opacity))
      canvasLayer.current?.style.setProperty('--intro-opacity', String(opacity))
      storyLayer.current?.style.setProperty('--intro-opacity', String(opacity))
    }
    if (reducedMotion) {
      setIntro(1)
      storyRef.current = 'intro'
      setStory('intro')
      return
    }
    let drawn: JourneyPose | null = null
    const render = () => {
      const pose = sampleJourney(playhead.current.progress)
      // Scrolling through a pause in the choreography costs no 3D frame.
      if (!drawn || !isSamePose(drawn, pose)) modelRef.current?.setJourneyProgress(pose.progress)
      if (drawn?.introOpacity !== pose.introOpacity) setIntro(pose.introOpacity)
      drawn = pose
      const nextStory: StoryPhase = pose.progress < 0.27 ? 'intro' : pose.phase === 'balcony' ? 'intro' : pose.phase
      if (storyRef.current !== nextStory) { storyRef.current = nextStory; setStory(nextStory) }
    }
    const tween = gsap.to(playhead.current, {
      progress: 1, ease: 'none', onUpdate: render,
      scrollTrigger: { trigger: section.current, start: () => `top ${header.current?.offsetHeight ?? 96}px`, end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
    })
    render()
    ScrollTrigger.refresh()
    return () => { tween.scrollTrigger?.kill(); tween.kill() }
  }, [clientReady, reducedMotion])

  // A model that arrives mid-scroll starts at the current position.
  useLayoutEffect(() => {
    modelRef.current = model
    if (reducedMotion) model?.reset()
    else model?.setJourneyProgress(sampleJourney(playhead.current.progress).progress)
  }, [model, reducedMotion])

  useLayoutEffect(() => {
    if (!clientReady || reducedMotion) return
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        gsap.fromTo(element, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out', delay: Number(element.dataset.revealDelay ?? 0), scrollTrigger: { trigger: element, start: 'top 92%', once: true } })
      })
    })
    return () => context.revert()
  }, [clientReady, reducedMotion])

  function closeMenu() { setMenuOpen(false) }

  return <div className={reducedMotion ? 'site reduced-motion' : 'site'}>
    <a className="skip-link" href="#kurumsal">İçeriğe geç</a>
    <header className="site-header" ref={header}>
      <div className="header-inner">
        <a className="brand-plate" href="#anasayfa" aria-label="ERSOYLAR Mobil Asansör, anasayfa" onClick={closeMenu}><img src="/brand/ersoylar-logo.webp" alt="ERSOYLAR Mobil Asansör" width="480" height="288" fetchPriority="high" /></a>
        <button className="mobile-menu-toggle" ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen((open) => !open)}><span>{menuOpen ? 'Kapat' : 'Menü'}</span><Icon name={menuOpen ? 'close' : 'menu'} /></button>
        <nav className={`main-nav${menuOpen ? ' is-open' : ''}`} id="main-nav" aria-label="Ana menü">
          {navigation.map((link) => <a key={link.id} href={`#${link.id}`} aria-current={activeSection === link.id ? 'location' : undefined} onClick={closeMenu}>{link.label}</a>)}
          <a href="#iletisim" className="nav-contact" aria-current={activeSection === 'iletisim' ? 'location' : undefined} onClick={closeMenu}>İletişim</a>
        </nav>
      </div>
      {menuOpen && <button className="menu-backdrop" type="button" aria-label="Menüyü kapat" onClick={closeMenu} />}
      <div className="contact-bar" role="group" aria-label="Hızlı iletişim">
        <div className="contact-bar-inner">
          <p>Mobil yük asansörü için hemen iletişime geçin</p>
          <div className="contact-bar-actions">
            <a className="action-whatsapp" href={whatsappUrl()} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp’tan yaz</a>
            <a className="action-call" href={`tel:${business.phone}`}><Icon name="phone" />Hemen ara<span className="action-number">{business.phoneDisplay}</span></a>
          </div>
        </div>
      </div>
    </header>

    <main>
      <section className="scene-section" id="anasayfa" ref={section} aria-labelledby="scene-title">
        <div className="scene-stage" ref={stage} data-story={story}>
          <div className="scene-background" aria-hidden="true"><span className="background-word">ERSOYLAR</span></div>
          <div className="intro" ref={intro}>
            <p className="hero-location"><Icon name="pin" />Sancaktepe · İstanbul Anadolu Yakası</p>
            <p className="eyebrow">YÜKSEKLERDE BAŞLAYAN BİR HAREKET</p>
            <h1 id="scene-title">Mobil yük<br />asansörü<br /><span>hizmeti.</span></h1>
            <p className="intro-copy">Sancaktepe ve İstanbul Anadolu Yakası’nda mobil yük asansörü ihtiyacınız için yükünüzü ve erişim noktasını birlikte planlayalım.</p>
            <div className="hero-actions">
              <a className="button action-whatsapp" href={whatsappUrl()} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp’tan yazın</a>
              <a className="button action-call" href={`tel:${business.phone}`}><Icon name="phone" />Hemen arayın</a>
            </div>
          </div>
          <div className="canvas-layer" ref={canvasLayer}><SceneBoundary>{clientReady ? <Suspense fallback={<ScenePlaceholder />}><SceneCanvas view={reducedMotion ? 'overview' : 'journey'} resetKey={0} onReady={onReady} /></Suspense> : <ScenePlaceholder />}</SceneBoundary></div>
          <div className="story-layer" ref={storyLayer}>{stories.map((card) => <article key={card.phase} className={`story-card story-${card.phase}`} aria-hidden={story !== card.phase}>
            <p className="story-kicker">{card.kicker}</p><h2>{card.title.split('\n').map((line, index) => <span key={line}>{index > 0 && <>{' '}<br /></>}{line}</span>)}</h2><p className="story-description">{card.text}</p><div className="story-card-bottom">{card.tag}</div>
          </article>)}</div>
        </div>
      </section>
      <CorporateSections />
    </main>
  </div>
}
