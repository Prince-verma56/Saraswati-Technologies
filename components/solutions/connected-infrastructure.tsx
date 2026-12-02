import Link from "next/link"
import {
  Activity,
  ArrowRight,
  Cloud,
  Database,
  KeyRound,
  ShieldCheck,
} from "lucide-react"
import { Container } from "@/components/layout/container"
import { WordReveal } from "@/components/animation/word-reveal"
import { Button } from "@/components/ui/button"
import { ConnectedInfrastructureGlobe } from "@/components/solutions/connected-infrastructure-globe"

const CAPABILITIES = [
  "Managed SAP hosting",
  "Secure remote access",
  "24x7 technical Basis support",
]

const SERVICES = [
  { label: "Managed SAP Hosting", icon: Cloud, position: "lg:left-0 lg:top-[14%]" },
  { label: "Secure Remote Access", icon: KeyRound, position: "lg:right-0 lg:top-[22%]" },
  { label: "Enterprise Security", icon: ShieldCheck, position: "lg:bottom-[31%] lg:left-0" },
  { label: "Backup & Recovery", icon: Database, position: "lg:bottom-[26%] lg:right-0" },
  {
    label: "SAP Basis Support",
    icon: Activity,
    position: "lg:bottom-[6%] lg:left-1/2 lg:-translate-x-1/2",
  },
]

export function ConnectedInfrastructure() {
  return (
    <section
      id="connected-infrastructure"
      className="relative isolate overflow-hidden border-y border-border/70 bg-[linear-gradient(125deg,#f9fbff_0%,#f1f6ff_52%,#f7f5ff_100%)] py-16 sm:py-20 lg:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/2 size-[34rem] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(111,168,255,0.14),rgba(179,164,255,0.08)_42%,transparent_70%)] blur-2xl"
      />

      <Container className="relative">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-8 xl:gap-14">
          <div className="relative z-10 max-w-2xl">
            <p
              data-motion="softReveal"
              className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-primary"
            >
              Connected Infrastructure
            </p>

            <WordReveal
              as="h2"
              text="One Connected SAP Ecosystem."
              className="max-w-[13ch] text-[clamp(2.65rem,5.2vw,5rem)] font-semibold leading-[0.98] tracking-[-0.055em] text-ink"
            />

            <p
              data-motion="textLineReveal"
              className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Bring your SAP environments together through managed hosting,
              secure remote access, enterprise infrastructure and continuous
              technical support.
            </p>

            <ul
              data-motion="staggerReveal"
              className="mt-7 grid gap-3 text-sm font-medium text-ink sm:grid-cols-2 lg:grid-cols-1"
            >
              {CAPABILITIES.map((capability) => (
                <li key={capability} className="flex items-center gap-2.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full border border-primary/15 bg-white/75 text-primary shadow-xs">
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </span>
                  {capability}
                </li>
              ))}
            </ul>

            <div data-motion="softReveal" className="mt-8 flex flex-wrap gap-3">
              <Button
                size="lg"
                className="gap-2 text-sm font-semibold"
                render={<Link href="/contact" />}
              >
                Talk to an Architect
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="text-sm font-semibold"
                render={<Link href="/products" />}
              >
                Explore SAP Systems
              </Button>
            </div>
          </div>

          <figure className="relative mx-auto w-full max-w-[680px] lg:min-h-[620px]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[8%] rounded-full bg-[radial-gradient(ellipse,rgba(115,178,255,0.15),rgba(165,160,255,0.08)_48%,transparent_72%)] blur-2xl"
            />

            <div
              data-motion="architectureReveal"
              className="relative mx-auto aspect-square w-full max-w-[620px]"
            >
              <ConnectedInfrastructureGlobe />
            </div>

            <ul
              data-motion="staggerReveal"
              className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:mt-0 lg:contents"
            >
              {SERVICES.map(({ label, icon: Icon, position }, index) => (
                <li
                  key={label}
                  className={`flex min-h-14 items-center gap-2.5 rounded-2xl border border-white/90 bg-white/85 px-3 py-2.5 shadow-[0_10px_28px_rgba(59,94,153,0.09)] backdrop-blur-md sm:gap-3 sm:px-3.5 lg:absolute lg:z-10 lg:w-[196px] ${position} ${
                    index === SERVICES.length - 1
                      ? "col-span-2 mx-auto w-[calc(50%-0.35rem)] sm:col-span-1 sm:mx-0 sm:w-auto lg:w-[196px]"
                      : ""
                  }`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 text-primary ring-1 ring-primary/10">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-xs font-semibold leading-snug text-ink sm:text-[13px]">
                    {label}
                  </span>
                </li>
              ))}
            </ul>
            <figcaption className="sr-only">
              Interactive globe marking the Saraswati Technologies office in Sri Ganganagar, Rajasthan, and the
              cities of clients quoted on this site (Mumbai, Noida and London), with illustrative connection arcs.
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  )
}
