import Image from "next/image"
import Link from "next/link"
import { ArrowDown, BookOpen, ShieldCheck } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics/attributes"
import { PLATFORM_LABELS, type DownloadPlatform } from "@/lib/downloads/format"
import { PlatformMark } from "./platform-mark"

/**
 * The masthead of the download centre.
 *
 * A server component with no interactivity, so it belongs to the prerendered
 * shell and is on screen before anything else resolves. The artwork is the
 * project's own remote-access render — the same visual language as the rest of
 * the site, rather than a stock photograph of a laptop.
 *
 * The platform tiles are built from what is actually published. A hero
 * advertising macOS on a site with no Mac package would be the first thing a
 * visitor read and the first thing that was wrong.
 */
export function DownloadsHero({
  platforms,
  hasGuides,
  packageCount,
}: {
  platforms: DownloadPlatform[]
  hasGuides: boolean
  packageCount: number
}) {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-brand-mist/80 to-background pb-14 pt-14 sm:pt-16 lg:pb-20 lg:pt-20">
      <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-60" />
      {/* A soft blue bloom behind the artwork, so the render sits in light
          rather than on a flat panel. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-12%] top-[-18%] hidden size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(23,107,255,0.14)_0%,rgba(115,86,245,0.07)_45%,transparent_70%)] blur-2xl lg:block"
      />

      <Container className="relative">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <p className="text-eyebrow mb-5 flex items-center gap-2.5 text-primary">Software &amp; Resources</p>
            <h1 data-motion="lines" className="text-masthead max-w-[16ch] text-ink">
              Your Software, Ready to Get Started.
            </h1>
            <p data-motion="softReveal" className="text-lead mt-6 max-w-xl text-body">
              Official installation packages and step-by-step setup instructions from Saraswati Technologies — pick the build for your
              operating system and follow the documentation through to a working system.
            </p>

            <div data-motion="softReveal" className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" render={<Link href="#packages" />} {...track("downloads.hero.browse", "Browse Downloads")}>
                <ArrowDown aria-hidden="true" /> Browse Downloads
              </Button>
              {hasGuides && (
                <Button size="lg" variant="outline" render={<Link href="#guides" />} {...track("downloads.hero.guides", "View Installation Guide")}>
                  <BookOpen aria-hidden="true" /> View Installation Guide
                </Button>
              )}
            </div>

            {platforms.length > 0 && (
              <div data-motion="softReveal" className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Available for</span>
                <ul className="flex flex-wrap items-center gap-3">
                  {platforms.map((platform) => (
                    <li key={platform} className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                      <PlatformMark platform={platform} size="sm" />
                      {PLATFORM_LABELS[platform]}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="relative lg:col-span-5">
            <div
              data-motion="clipReveal"
              className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-brand-mist shadow-float ring-1 ring-inset ring-white/50"
            >
              <Image
                src="/images/experience/remote-access.png"
                alt="Secure remote access to a hosted SAP environment from a desktop workstation"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/45 via-transparent to-transparent" />

              {packageCount > 0 && (
                <div className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-2xl border border-white/25 bg-white/85 px-4 py-3 shadow-[0_18px_40px_-24px_rgba(13,29,82,0.6)] backdrop-blur-md">
                  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ShieldCheck className="size-4.5" />
                  </span>
                  <p className="text-[12.5px] leading-snug text-body">
                    <strong className="font-bold text-ink">
                      {packageCount} official package{packageCount === 1 ? "" : "s"}
                    </strong>{" "}
                    published by Saraswati Technologies.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
