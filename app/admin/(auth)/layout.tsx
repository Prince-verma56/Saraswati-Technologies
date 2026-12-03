import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, ShieldCheck } from "lucide-react"
import type * as React from "react"

/**
 * Sign-in, setup and recovery screens: two floating rounded cards on a soft
 * canvas. On desktop the whole composition is locked to one viewport (sizes
 * scale with viewport height, so it fits laptop screens such as 1536×738);
 * the form card scrolls internally only if a long form needs it. Below lg the
 * image card is hidden and the page scrolls normally.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#eceff5] p-2.5 sm:p-3 lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {/* Explicit minmax(0,1fr) column: content can never widen the page on mobile. */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-2.5 sm:gap-3 lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)]">
        {/* ── Form column ─────────────────────────────────────────────── */}
        <div className="flex flex-col gap-2.5 sm:gap-3 lg:min-h-0">
          <main className="flex min-h-0 flex-1 flex-col rounded-[1.75rem] bg-white px-6 py-6 shadow-[0_1px_2px_rgba(17,26,58,0.04)] sm:px-10 sm:py-8 lg:overflow-y-auto lg:px-[clamp(2.5rem,5vw,5rem)] lg:py-[clamp(1.25rem,3.6svh,2.25rem)]">
            {/* Background-free logo; the box crops the artwork's transparent padding so the mark reads clearly. */}
            <Link
              href="/"
              className="inline-flex w-fit shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
              aria-label="Saraswati Technologies website"
            >
              <Image
                src="/logos/SaraswatiTechLogo.png"
                alt="Saraswati Technologies"
                width={2172}
                height={724}
                priority
                sizes="260px"
                className="h-[28px] w-[224px] object-cover object-center sm:h-[32px] sm:w-[260px]"
              />
            </Link>
            <div className="flex flex-1 items-center py-[clamp(1.25rem,4svh,2.5rem)]">
              <div className="w-full max-w-[24rem]">{children}</div>
            </div>
          </main>

          <aside className="flex shrink-0 items-center justify-between gap-4 rounded-[1.75rem] bg-white px-5 py-3 shadow-[0_1px_2px_rgba(17,26,58,0.04)] sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eef3ff] text-primary">
                <ShieldCheck className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-ink">Invitation-only access</p>
                <p className="truncate text-[12.5px] text-muted-foreground">New administrators are invited by a Super Admin.</p>
              </div>
            </div>
            <Link
              href="/"
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/70 text-ink transition-colors hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              aria-label="Visit the public website"
            >
              <ArrowUpRight className="size-[18px]" />
            </Link>
          </aside>
        </div>

        {/* ── Image card ──────────────────────────────────────────────── */}
        {/* Mobile/tablet: a visual-first banner card above the form. Desktop: the right-hand panel. */}
        <section aria-label="About the admin panel" className="relative order-first h-[14.5rem] min-h-0 overflow-hidden rounded-[1.75rem] bg-[#0c1c50] sm:h-[19rem] lg:order-none lg:h-auto">
          <Image src="/images/hero/HeroFinalImg.png" alt="" fill priority sizes="(max-width: 1024px) 100vw, 52vw" className="object-cover object-[62%_62%] lg:object-[64%_center]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,24,66,0.7)_0%,rgba(9,24,66,0.16)_36%,rgba(9,24,66,0)_58%,rgba(9,24,66,0.32)_100%)]" />

          <div className="absolute inset-x-0 top-0 p-5 sm:p-7 lg:p-10">
            <h2 className="max-w-[17ch] text-2xl font-medium leading-[1.15] tracking-[-0.03em] text-white sm:text-3xl xl:text-4xl">
              One calm, secure place to run the Saraswati website.
            </h2>
          </div>

          <div className="absolute inset-x-3 bottom-3 rounded-[1.4rem] border border-white/25 bg-white/14 p-3 backdrop-blur-xl sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center">
                <span aria-hidden="true" className="size-10 shrink-0 rounded-full border border-white/70" />
                <span className="-ml-4 truncate rounded-full border border-white/70 px-5 py-2.5 text-[13px] font-medium text-white">Admin Control Center</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full border border-white/30 text-white/45">
                  <ShieldCheck className="size-[18px]" />
                </span>
                <Link
                  href="/"
                  className="flex size-11 items-center justify-center rounded-full border border-white/80 text-white transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  aria-label="Visit the public website"
                >
                  <ArrowUpRight className="size-[18px]" />
                </Link>
              </div>
            </div>
            <p className="mt-[clamp(0.75rem,2.4svh,1.25rem)] hidden max-w-md text-[14px] leading-relaxed text-white/90 sm:block">
              Edit pages, publish services and case studies, and follow up on enquiries — every change starts as a draft and is recorded in the audit log.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
