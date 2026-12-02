import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { COMPANY_METRICS } from "@/data/mock/homepage-data"

/** Milestones stated on the company's own website (see brain/01-source-audit). */
const MILESTONES = [
  { year: "2015", text: "Began offering SAP hosting and remote server access." },
  { year: "2021", text: "Became an SAP PE Service Partner." },
  { year: "Today", text: "Cloud and on-premises SAP hosting with 24×7 technical Basis support." },
]

export function AboutSection() {
  return (
    <section id="about" className="section-y relative w-full overflow-hidden bg-gradient-to-b from-background via-brand-mist/50 to-background" aria-labelledby="home-about-heading">
      <Container>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Story */}
          <div className="lg:col-span-5 lg:pt-6">
            <p className="text-eyebrow mb-4 flex items-center gap-3 text-primary">
              <span data-motion="softReveal" data-motion-delay="0.3">About Saraswati Technologies</span>
            </p>
            <h2 id="home-about-heading" data-motion="lines" data-motion-delay="0.35" className="text-section text-ink">
              SAP infrastructure specialists since 2015
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.45" className="text-lead mt-5 text-body">
              A technology company focused on SAP hosting, cloud and server access, implementation, upgrades and integration — supported by a technical team available around the clock.
            </p>

            <ol className="mt-9 space-y-0 border-l border-ink/10 pl-6">
              {MILESTONES.map((milestone) => (
                <li key={milestone.year} data-motion="slideIn" data-motion-from="left" className="relative pb-6 last:pb-0">
                  <span aria-hidden="true" className="absolute -left-[1.83rem] top-1 size-3 rounded-full border-2 border-primary bg-background" />
                  <span className="font-mono text-xs font-bold text-primary">{milestone.year}</span>
                  <p className="mt-1 text-[15px] font-semibold leading-snug text-ink">{milestone.text}</p>
                </li>
              ))}
            </ol>

            <div data-motion="softReveal" className="mt-9">
              <Button
                className="h-11 gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-primary"
                render={<Link href="/about" />}
              >
                Our story
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Visual + metrics */}
          <div className="relative lg:col-span-7">
            <div data-motion="wipeUp" className="relative aspect-[16/11] overflow-hidden rounded-[2rem] shadow-float">
              <Image
                src="/images/company/about-office.png"
                alt="Illustrative render of a modern glass office building at dusk"
                fill
                sizes="(max-width: 1024px) 100vw, 56vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/55 via-brand-night/5 to-transparent" />
            </div>

            <dl data-motion="staggerReveal" data-motion-children="popIn" className="relative -mt-14 grid grid-cols-3 gap-2.5 px-3 sm:-mt-16 sm:gap-4 sm:px-8">
              {COMPANY_METRICS.map((metric) => (
                <div key={metric.label} className="hero-glass flex flex-col-reverse rounded-2xl px-3 py-4 sm:px-5 sm:py-5">
                  <dt className="mt-1 text-[11px] font-medium leading-tight text-body/80 sm:text-sm">{metric.label}</dt>
                  <dd className="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">{metric.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Container>
    </section>
  )
}
