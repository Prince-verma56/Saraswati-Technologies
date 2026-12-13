"use client"

import * as React from "react"
import Image from "next/image"
import { gsap } from "@/lib/animation/gsap"

export const SITE_INTRO_REVEAL_EVENT = "saraswati:intro-reveal"
export const HERO_READY_EVENT = "saraswati:hero-ready"

/** Minimum time on screen (so all four stages can be read) and the hard cap. */
const MIN_VISIBLE_MS = 1400
const MAX_WAIT_MS = 5000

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
export const siteIntroGateScript = `(function(){try{var d=document.documentElement,p=location.pathname;if(p.indexOf("/admin")===0||p.indexOf("/showcase")===0||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;var seen=null;try{seen=sessionStorage.getItem("st-intro-shown")}catch(e){}if(seen==="1")return;try{sessionStorage.setItem("st-intro-shown","1")}catch(e){}d.setAttribute("data-intro","pending");d.setAttribute("data-site-preloader-active","true");var release=function(){d.removeAttribute("data-site-preloader-active");if(d.getAttribute("data-intro")==="pending"){d.setAttribute("data-intro","done");d.setAttribute("data-intro-revealed-at",String(Math.round(performance.now())));d.setAttribute("data-intro-revealed","1");window.dispatchEvent(new Event("${SITE_INTRO_REVEAL_EVENT}"))}};setTimeout(release,${MAX_WAIT_MS + 2000});window.addEventListener("pageshow",function(ev){if(ev.persisted)release()})}catch(e){try{document.documentElement.removeAttribute("data-site-preloader-active")}catch(_){}}})();`

/**
 * How long after the curtain unlocks an entrance may still be prepared.
 *
 * `unlock()` fires half a second into a one-second lift, so for about another
 * second the sheet is still over the page: a component that hydrates inside
 * that window can set hidden start states and play its entrance with nothing
 * on screen to flicker. Past it the page is genuinely being read, and hiding
 * content in order to re-reveal it would be a flash, not an entrance.
 */
const REVEAL_GRACE_MS = 1000

/**
 * Work the curtain waits for before it lifts.
 *
 * The curtain's whole purpose is to cover preparation, but the two systems
 * that prepare entrances — the hero's own timeline and the shared reveal
 * surface — hydrate on their own schedule, which on a cold compile or a slow
 * network can land *after* the sheet has gone. That is the "preloader
 * finishes and the whole page is simply there" failure: by then nothing can be
 * hidden without flickering, so every entrance is skipped. A hold lets those
 * systems say "not yet".
 *
 * A hold can only ever delay. It is ignored once `MAX_WAIT_MS` has passed, and
 * neither the component watchdog nor the gate script's own timer consults it
 * at all, so a hold that is never released cannot strand the page.
 */
const introHolds = new Set<symbol>()

export function holdSiteIntro(): () => void {
  if (typeof document === "undefined" || document.documentElement.dataset.intro !== "pending") {
    return () => {}
  }
  const token = Symbol("site-intro-hold")
  introHolds.add(token)
  return () => {
    introHolds.delete(token)
  }
}

/**
 * - "none": no curtain this load, or it has already gone; the page shows as painted.
 * - "waiting": curtain is up; entrances wait for the reveal.
 * - "revealed": the curtain is lifting but still covers the page; entrances play now.
 *
 * What separates "revealed" from "none" is time, not a flag: a caller that
 * arrives while the sheet is still moving may still choreograph, and one that
 * arrives after it has gone may not.
 */
export function getSiteIntroState(): "none" | "waiting" | "revealed" {
  if (typeof document === "undefined") return "none"
  const { dataset } = document.documentElement
  if (dataset.introRevealed === "1") {
    const revealedAt = Number(dataset.introRevealedAt)
    return Number.isFinite(revealedAt) && performance.now() - revealedAt < REVEAL_GRACE_MS ? "revealed" : "none"
  }
  return dataset.intro === "pending" ? "waiting" : "none"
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
 * Site intro curtain.
 *
 * A restrained architectural reveal: one soft brand light, the wordmark wiped
 * into view, and a hairline rule carrying *measured* progress (web fonts plus
 * every eagerly loaded image). At 100 % the sheet lifts and the page sharpens
 * underneath.
 *
 * It deliberately performs as little as possible. An enterprise hosting brand
 * is better served by a fast, quiet hand-off than by animated props, and the
 * curtain never narrates work it is not doing — the only words on screen are
 * the company's own name and what it does.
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
    let lifting = false
    /**
     * The curtain is painted by the gate script from the very first frame, so time
     * already spent waiting for JavaScript counts: when the bundle boots late (slow
     * network, cold dev compile), the minimum window and stage holds shrink instead of
     * stacking a full extra 2.2 s on top of the wait.
     */
    const bootedLate = performance.now() > 1500
    const minVisibleMs = bootedLate ? 1000 : MIN_VISIBLE_MS
    document.fonts?.ready.then(() => { fontsReady = true })

    const q = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector))
    // Scopes every tween to this subtree so `revert()` cleans up on unmount.
    const ctx = gsap.context(() => {}, root)

    // The lockup enters via CSS from the first painted frame, so there is no
    // JavaScript entrance to choreograph here — only the progress loop.
    const boot = requestAnimationFrame(() => {
      if (cancelled) return
      frame = requestAnimationFrame(tick)
    })

    const finish = () => {
      if (html.dataset.intro === "pending") html.dataset.intro = "done"
      html.removeAttribute("data-site-preloader-active")
    }

    /** Idempotent scroll release — the part that must NEVER fail to happen. */
    const unlock = () => {
      if (html.dataset.introRevealed === "1") return
      html.removeAttribute("data-site-preloader-active")
      html.dataset.introRevealedAt = String(Math.round(performance.now()))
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
        tl.to(q("[data-intro-stack]"), { y: -18, autoAlpha: 0, duration: 0.5, ease: "power2.in" }, 0.3)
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

    /**
     * Ready *and* nobody is still preparing an entrance beneath the sheet.
     *
     * Holds are consulted live rather than awaited, because one can be taken
     * after the readiness race has already settled. They stop counting at
     * `MAX_WAIT_MS`, which is the same budget readiness itself is given: a
     * component that is still preparing by then has had its chance, and the
     * page matters more than its entrance.
     */
    const settled = () => ready && (introHolds.size === 0 || performance.now() >= MAX_WAIT_MS)

    // Progress: eases toward min(measured, elapsed / minimum). Never 100 % before ready.
    const tick = () => {
      if (cancelled) return
      // Measured from navigation start: the curtain has been visible since the first paint.
      const elapsed = performance.now()
      const done = settled()
      const timeCap = Math.min(1, elapsed / minVisibleMs)
      const target = done ? timeCap : Math.min(timeCap, measureProgress(fontsReady), 0.97)
      shown += (target - shown) * 0.16
      if (Math.abs(target - shown) < 0.003) shown = target
      if (counterRef.current) counterRef.current.textContent = String(Math.round(shown * 100))
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown})`
      if (done && shown >= 1) {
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
      ctx.revert()
    }
  }, [])

  return (
    <div ref={rootRef} className="site-intro" aria-hidden="true">
      <div data-intro-panel className="site-intro-panel">
        <div className="intro-light" />

        <div data-intro-stack className="intro-stack">
          <div className="intro-brand">
            <Image
              src="/logos/SaraswatiTechLogo.png"
              alt=""
              width={2172}
              height={724}
              loading="eager"
              fetchPriority="high"
              sizes="(max-width: 640px) 200px, 280px"
              className="h-[48px] w-[200px] object-cover object-center sm:h-[60px] sm:w-[280px]"
            />
          </div>
          <span className="intro-brand-sub">SAP Hosting &amp; Cloud Managed Services</span>

          <div className="intro-meter">
            <span className="intro-track">
              <span ref={barRef} className="intro-bar" />
            </span>
            <span className="intro-percent">
              <span ref={counterRef}>0</span>
              <span className="intro-percent-sign">%</span>
            </span>
          </div>
        </div>

        <svg className="site-intro-edge" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
          <path data-intro-edge d="M0,0 L1440,0 L1440,0 Q720,140 0,0 Z" />
        </svg>
      </div>
    </div>
  )
}
