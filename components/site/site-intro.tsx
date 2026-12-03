"use client"

import * as React from "react"
import Image from "next/image"
import { gsap } from "@/lib/animation/gsap"

export const SITE_INTRO_REVEAL_EVENT = "saraswati:intro-reveal"
export const HERO_READY_EVENT = "saraswati:hero-ready"

/** Minimum time on screen (so all four stages can be read) and the hard cap. */
const MIN_VISIBLE_MS = 1900
const MAX_WAIT_MS = 5000

interface IntroStage {
  label: string
  image: string
  /** Supporting floating tiles: product render, position and entrance direction. */
  tiles: { image: string; className: string; from: { x: number; y: number; rotate: number } }[]
}

/** Four stages, each built from the project's own transparent SAP renders. */
const STAGES: IntroStage[] = [
  {
    label: "Initializing infrastructure",
    image: "/images/PNGS/01-sap-server-infrastructure.png",
    tiles: [
      { image: "/images/generated/products/sap-hana.png", className: "left-[2%] top-[14%]", from: { x: -40, y: 30, rotate: -12 } },
      { image: "/images/generated/products/sap-s4hana.png", className: "right-[0%] bottom-[18%]", from: { x: 40, y: 40, rotate: 10 } },
    ],
  },
  {
    label: "Connecting cloud services",
    image: "/images/PNGS/02-sap-cloud-infrastructure.png",
    tiles: [
      { image: "/images/generated/products/sap-btp.png", className: "right-[2%] top-[10%]", from: { x: 30, y: -40, rotate: 14 } },
      { image: "/images/generated/products/sap-business-data-cloud-bdc.png", className: "left-[0%] bottom-[20%]", from: { x: -50, y: 20, rotate: -8 } },
    ],
  },
  {
    label: "Establishing secure connectivity",
    image: "/images/PNGS/03-sap-global-infinity-platform.png",
    tiles: [
      { image: "/images/generated/products/sap-pi-po.png", className: "left-[4%] top-[8%]", from: { x: -30, y: -40, rotate: -16 } },
      { image: "/images/generated/products/sap-mdg.png", className: "right-[3%] bottom-[16%]", from: { x: 50, y: 10, rotate: 12 } },
    ],
  },
  {
    label: "Preparing your experience",
    image: "/images/PNGS/04-sap-digital-dashboard.png",
    tiles: [
      { image: "/images/generated/products/sap-bw-bi.png", className: "right-[1%] top-[12%]", from: { x: 40, y: -30, rotate: 10 } },
      { image: "/images/generated/products/sap-sac-bi-planning-with-s-4hana-2025.png", className: "left-[1%] bottom-[18%]", from: { x: -40, y: 40, rotate: -10 } },
    ],
  },
]

/**
 * Inline <head> script. Runs before first paint, so the curtain is either shown
 * from the very first frame or never at all — and only on the FIRST full page
 * load of a browser session (never on later reloads or other pages in the same
 * tab, never on admin/showcase prototypes, never with reduced motion). Because
 * the curtain locks scrolling while it is up, every later load must start fully
 * scrollable. Three independent releases guarantee the page can never stay
 * locked: this script's own hard timer, a bfcache `pageshow` restore, and the
 * component's watchdogs — none of them depend on requestAnimationFrame, which
 * browsers pause in background tabs.
 */
export const siteIntroGateScript = `(function(){try{var d=document.documentElement,p=location.pathname;if(p.indexOf("/admin")===0||p.indexOf("/showcase")===0||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;var seen=null;try{seen=sessionStorage.getItem("st-intro-shown")}catch(e){}if(seen==="1")return;try{sessionStorage.setItem("st-intro-shown","1")}catch(e){}d.setAttribute("data-intro","pending");d.setAttribute("data-site-preloader-active","true");var release=function(){d.removeAttribute("data-site-preloader-active");if(d.getAttribute("data-intro")==="pending"){d.setAttribute("data-intro","done");d.setAttribute("data-intro-revealed","1");window.dispatchEvent(new Event("${SITE_INTRO_REVEAL_EVENT}"))}};setTimeout(release,${MAX_WAIT_MS + 2000});window.addEventListener("pageshow",function(ev){if(ev.persisted)release()})}catch(e){try{document.documentElement.removeAttribute("data-site-preloader-active")}catch(_){}}})();`

/**
 * - "none": no curtain this load; the page shows as painted.
 * - "waiting": curtain is up; entrances wait for the reveal.
 * - "revealed": the curtain is already lifting; entrances play now.
 */
export function getSiteIntroState(): "none" | "waiting" | "revealed" {
  if (typeof document === "undefined") return "none"
  const { dataset } = document.documentElement
  if (dataset.intro !== "pending") return "none"
  return dataset.introRevealed === "1" ? "revealed" : "waiting"
}

/** Called by the hero once hydrated, so the curtain never lifts onto an unprepared hero. */
export function announceHeroReady() {
  document.documentElement.dataset.heroReady = "1"
  window.dispatchEvent(new Event(HERO_READY_EVENT))
}

/** Measured loading progress (0–1): web fonts plus every eagerly loaded image on the page. */
function measureProgress(fontsReady: boolean) {
  const images = Array.from(document.images).filter((image) => image.loading !== "lazy")
  const imageShare = images.length === 0 ? 1 : images.filter((image) => image.complete).length / images.length
  return (fontsReady ? 0.15 : 0) + imageShare * 0.85
}

function waitForPageReady(): Promise<void> {
  const loaded =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }))
  const fonts = document.fonts?.ready.then(() => undefined) ?? Promise.resolve()
  const onHome = Boolean(document.getElementById("hero-frame"))
  const hero =
    !onHome || document.documentElement.dataset.heroReady === "1"
      ? Promise.resolve()
      : new Promise<void>((resolve) => window.addEventListener(HERO_READY_EVENT, () => resolve(), { once: true }))
  return Promise.all([loaded, fonts, hero]).then(() => undefined)
}

/**
 * Floating miniature-world preloader.
 *
 * A glass platform hosts four SAP renders that rise, settle and morph into one
 * another as *measured* loading progress crosses 25 / 50 / 75 %. Small glass tiles
 * with product renders drift in on their own paths, everything floats on its own
 * rhythm, and the scene follows the pointer on desktop. At 100 % the final scene
 * settles, the sheet lifts upward and the page sharpens into focus underneath.
 */
export function SiteIntro() {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const counterRef = React.useRef<HTMLSpanElement>(null)
  const barRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const root = rootRef.current
    const html = document.documentElement
    if (!root || html.dataset.intro !== "pending") return

    let cancelled = false
    let frame = 0
    let fontsReady = false
    let ready = false
    let shown = 0
    let stage = 0
    let stageChangedAt = performance.now()
    let lifting = false
    /**
     * The curtain is painted by the gate script from the very first frame, so time
     * already spent waiting for JavaScript counts: when the bundle boots late (slow
     * network, cold dev compile), the minimum window and stage holds shrink instead of
     * stacking a full extra 2.2 s on top of the wait.
     */
    const bootedLate = performance.now() > 1500
    /** Each stage holds at least this long so the sequence reads one by one. */
    const STAGE_HOLD_MS = bootedLate ? 420 : 560
    const minVisibleMs = bootedLate ? 1400 : MIN_VISIBLE_MS
    const isCompact = window.matchMedia("(max-width: 767px)").matches
    document.fonts?.ready.then(() => { fontsReady = true })

    const q = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector))
    const objects = q<HTMLElement>("[data-intro-object]")
    const labels = q<HTMLElement>("[data-intro-label]")
    const tilesFor = (index: number) => q<HTMLElement>(`[data-intro-tile="${index}"]`)

    // Static start states are applied synchronously (no flash of every stage at once).
    // Stage 1 is NOT reset here: it already rises via CSS from the first paint
    // (`.intro-object[data-intro-object="0"]`), so JS never replays it.
    const ctx = gsap.context(() => {
      gsap.set(objects.slice(1), { autoAlpha: 0 })
      gsap.set(labels.slice(1), { autoAlpha: 0, yPercent: 100 })
      STAGES.forEach((_, index) => gsap.set(tilesFor(index), { autoAlpha: 0, scale: 0.6 }))
    }, root)

    // Motion starts on the next frame. React StrictMode (development) mounts, unmounts
    // and remounts effects synchronously; the discarded run's frame is cancelled
    // before it fires, so nothing starts twice.
    const boot = requestAnimationFrame(() => {
      if (cancelled) return
      stageChangedAt = performance.now()
      ctx.add(() => {
        // Independent idle float per element (different amplitude/duration each).
        q<HTMLElement>("[data-intro-float]").forEach((element, index) => {
          const amplitude = isCompact ? 5 : 7 + (index % 3) * 3
          gsap.to(element, {
            y: `+=${amplitude}`,
            rotation: index % 2 ? 1.6 : -1.6,
            duration: 2.4 + (index % 4) * 0.45,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: (index % 5) * 0.2,
          })
        })

        // Stage 1's render is already rising (CSS); its tiles follow it in.
        enterTiles(0, 0.2)
      })
      frame = requestAnimationFrame(tick)
    })

    function enterTiles(index: number, delay = 0) {
      if (index !== stage) return
      tilesFor(index).forEach((tile, tileIndex) => {
        const from = STAGES[index].tiles[tileIndex]?.from ?? { x: 0, y: 30, rotate: 0 }
        const factor = isCompact ? 0.5 : 1
        gsap.fromTo(
          tile,
          { autoAlpha: 0, scale: 0.6, x: from.x * factor, y: from.y * factor, rotate: from.rotate },
          { autoAlpha: 1, scale: 1, x: 0, y: 0, rotate: 0, duration: 0.95, delay: delay + tileIndex * 0.14, ease: "back.out(1.4)" }
        )
      })
    }

    function goToStage(next: number) {
      const previous = stage
      stage = next
      stageChangedAt = performance.now()
      // Release any CSS entrance on the outgoing render so GSAP's inline styles apply.
      if (objects[previous]) objects[previous].style.animation = "none"
      ctx.add(() => {
        // Anything still entering from the previous stage is stopped where it is.
        gsap.killTweensOf([...tilesFor(previous), objects[previous], labels[previous]])
        const tl = gsap.timeline()
        // Outgoing scene recedes into depth and dissolves.
        tl.to(tilesFor(previous), { autoAlpha: 0, scale: 0.7, y: -20, duration: 0.45, stagger: 0.05, ease: "power2.in" }, 0)
        tl.to(objects[previous], { autoAlpha: 0, scale: 0.78, y: -26, rotateY: 22, filter: "blur(10px)", duration: 0.6, ease: "power2.in" }, 0)
        // Incoming render rises into the centre with a counter-rotation.
        tl.fromTo(
          objects[next],
          { autoAlpha: 0, scale: 0.8, y: 60, rotateY: -24, filter: "blur(10px)" },
          { autoAlpha: 1, scale: 1, y: 0, rotateY: 0, filter: "blur(0px)", duration: 1, ease: "expo.out" },
          0.28
        )
        tl.to(labels[previous], { autoAlpha: 0, yPercent: -100, duration: 0.4, ease: "power2.in" }, 0)
        tl.fromTo(labels[next], { autoAlpha: 0, yPercent: 100 }, { autoAlpha: 1, yPercent: 0, duration: 0.6, ease: "expo.out" }, 0.3)
        tl.call(() => enterTiles(next), [], 0.55)
      })
    }

    // Desktop pointer parallax: the whole world tilts gently towards the cursor.
    const scene = root.querySelector<HTMLElement>("[data-intro-scene]")
    let detachPointer = () => {}
    if (scene && !isCompact && window.matchMedia("(pointer: fine)").matches) {
      const rotateX = gsap.quickTo(scene, "rotationX", { duration: 0.9, ease: "power3.out" })
      const rotateY = gsap.quickTo(scene, "rotationY", { duration: 0.9, ease: "power3.out" })
      const onMove = (event: PointerEvent) => {
        rotateY(((event.clientX / window.innerWidth) - 0.5) * 12)
        rotateX(((event.clientY / window.innerHeight) - 0.5) * -8)
      }
      window.addEventListener("pointermove", onMove)
      detachPointer = () => window.removeEventListener("pointermove", onMove)
    }

    const finish = () => {
      if (html.dataset.intro === "pending") html.dataset.intro = "done"
      html.removeAttribute("data-site-preloader-active")
    }

    /** Idempotent scroll release — the part that must NEVER fail to happen. */
    const unlock = () => {
      if (html.dataset.introRevealed === "1") return
      html.removeAttribute("data-site-preloader-active")
      html.dataset.introRevealed = "1"
      window.dispatchEvent(new Event(SITE_INTRO_REVEAL_EVENT))
    }

    /**
     * Hard watchdog: plain timers keep running where requestAnimationFrame does
     * not (background tabs, stalled tweens). If the choreographed lift has not
     * released the page in time, drop the curtain instantly and move on — a
     * missing exit animation is fine; a page that cannot scroll is not.
     */
    const forceReveal = () => {
      if (html.dataset.intro !== "pending") {
        html.removeAttribute("data-site-preloader-active")
        return
      }
      // The lift is underway and the page already scrolls: let it finish cleanly.
      if (lifting && html.dataset.introRevealed === "1") return
      lifting = true
      unlock()
      finish() // `data-intro="done"` also hides the curtain via CSS immediately.
    }
    const watchdog = window.setTimeout(forceReveal, MAX_WAIT_MS + 1200)
    let liftFallback = 0

    const lift = () => {
      if (cancelled || lifting || html.dataset.intro !== "pending") return
      lifting = true
      // Even if the lift timeline below is killed or starved, the page unlocks.
      liftFallback = window.setTimeout(unlock, 1200)
      const panel = root.querySelector<HTMLElement>("[data-intro-panel]")
      const edge = root.querySelector<SVGPathElement>("[data-intro-edge]")
      const main = document.querySelector<HTMLElement>("main")

      // CSS entrance animations (both-fill) outrank inline styles; release them first.
      q<HTMLElement>("[data-intro-hud]").forEach((element) => {
        element.style.animation = "none"
        element.style.opacity = "1"
      })

      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: finish })
        // A beat for the completed composition, then hand over and lift the sheet.
        tl.to(q("[data-intro-hud]"), { autoAlpha: 0, y: -12, duration: 0.35, ease: "power2.in" }, 0.25)
        tl.to(scene, { scale: 1.06, y: -30, autoAlpha: 0, duration: 0.6, ease: "power2.in" }, 0.3)
        tl.call(() => {
          // The page is revealed: scrolling is released now, not after the sheet finishes.
          unlock()
          if (main) {
            gsap.fromTo(main, { filter: "blur(12px)" }, { filter: "blur(0px)", duration: 0.95, ease: "power2.out", clearProps: "filter" })
          }
        }, [], 0.5)
        if (panel) tl.to(panel, { yPercent: -100, duration: 1, ease: "expo.inOut" }, 0.5)
        if (edge) tl.to(edge, { attr: { d: "M0,0 L1440,0 L1440,0 Q720,0 0,0 Z" }, duration: 1, ease: "power2.inOut" }, 0.5)
      })
    }

    // Progress: eases toward min(measured, elapsed / minimum). Never 100 % before ready.
    const tick = () => {
      if (cancelled) return
      // Measured from navigation start: the curtain has been visible since the first paint.
      const elapsed = performance.now()
      const timeCap = Math.min(1, elapsed / minVisibleMs)
      const target = ready ? timeCap : Math.min(timeCap, measureProgress(fontsReady), 0.97)
      shown += (target - shown) * 0.16
      if (Math.abs(target - shown) < 0.003) shown = target
      const percent = Math.round(shown * 100)
      if (counterRef.current) counterRef.current.textContent = String(percent)
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown})`
      const stageForProgress = Math.min(STAGES.length - 1, Math.floor(shown * STAGES.length + 0.0001))
      const now = performance.now()
      if (stageForProgress > stage && now - stageChangedAt > STAGE_HOLD_MS) goToStage(stage + 1)
      if (ready && shown >= 1 && stage === STAGES.length - 1 && now - stageChangedAt > STAGE_HOLD_MS + 180) {
        lift()
        return
      }
      frame = requestAnimationFrame(tick)
    }

    const cap = new Promise<void>((resolve) => window.setTimeout(resolve, MAX_WAIT_MS))
    Promise.race([waitForPageReady(), cap]).then(() => {
      ready = true
    })

    return () => {
      // Development StrictMode re-runs this effect; only cancel, never release early.
      cancelled = true
      // Never leave the page scroll-locked once it has been revealed.
      if (html.dataset.introRevealed === "1") html.removeAttribute("data-site-preloader-active")
      window.clearTimeout(watchdog)
      window.clearTimeout(liftFallback)
      cancelAnimationFrame(boot)
      cancelAnimationFrame(frame)
      detachPointer()
      ctx.revert()
    }
  }, [])

  return (
    <div ref={rootRef} className="site-intro" aria-hidden="true">
      <div data-intro-panel className="site-intro-panel">
        <div className="intro-light" />

        <div className="intro-world">
          <div data-intro-scene className="intro-scene">
            <div className="intro-halo" />
            {STAGES.map((stage, index) => (
              <React.Fragment key={stage.image}>
                <div data-intro-object={index} className="intro-object">
                  <div data-intro-float className="intro-object-float">
                    <Image src={stage.image} alt="" fill loading="eager" fetchPriority={index === 0 ? "high" : "auto"} sizes="(max-width: 768px) 80vw, 440px" className="object-contain" />
                  </div>
                  <div className="intro-reflection">
                    <Image src={stage.image} alt="" fill loading="eager" sizes="(max-width: 768px) 80vw, 440px" className="object-contain" />
                  </div>
                </div>
                {stage.tiles.map((tile, tileIndex) => (
                  <div key={tile.image} data-intro-tile={index} className={`intro-tile ${tile.className} ${tileIndex === 1 ? "max-md:hidden" : ""}`}>
                    <div data-intro-float className="intro-tile-float">
                      <Image src={tile.image} alt="" fill loading="eager" sizes="96px" className="object-contain p-[14%]" />
                    </div>
                  </div>
                ))}
              </React.Fragment>
            ))}
            <div className="intro-platform">
              <span className="intro-platform-ring" />
            </div>
          </div>
        </div>

        <div data-intro-hud className="intro-hud">
          <div className="intro-labels">
            {STAGES.map((stage, index) => (
              <span key={stage.label} data-intro-label={index} className="intro-label">
                {stage.label}
              </span>
            ))}
          </div>
          <div className="intro-percent">
            <span ref={counterRef}>0</span>
            <span className="intro-percent-sign">%</span>
          </div>
          <span className="intro-track">
            <span ref={barRef} className="intro-bar" />
          </span>
        </div>

        <div data-intro-hud className="intro-brand">
          <Image
            src="/logos/SaraswatiTechLogo.png"
            alt=""
            width={2172}
            height={724}
            loading="eager"
            sizes="(max-width: 640px) 184px, (max-width: 1024px) 220px, 256px"
            className="h-[42px] w-[180px] object-cover object-center sm:h-[50px] sm:w-[220px]"
          />
          <span className="intro-brand-sub">SAP Hosting &amp; Cloud Managed Services</span>
        </div>

        <svg className="site-intro-edge" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
          <path data-intro-edge d="M0,0 L1440,0 L1440,0 Q720,140 0,0 Z" />
        </svg>
      </div>
    </div>
  )
}
