import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { Award, Server, Users, ArrowRight } from "lucide-react"
import { COMPANY_METRICS } from "@/data/mock/homepage-data"
import { BrandGlassIcon } from "@/components/media/brand-glass-icon"

export function AboutSection() {
  return (
    <section className="w-full py-14 sm:py-20 bg-surface-soft/40" id="about">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Area: Company Story */}
          <div className="lg:col-span-4 space-y-5 text-left">
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                About Us
              </span>
            </div>

            <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-[2rem] lg:text-[2.25rem] font-bold text-ink tracking-tight leading-tight">
              Saraswati Technologies
            </h2>

            <p className="text-xs sm:text-sm text-body leading-relaxed max-w-sm">
              A technology-driven company specializing in SAP hosting, implementation and
              managed services.
            </p>

            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 rounded-full border-border/80 bg-white text-xs font-semibold hover:border-primary/40 hover:text-deep-blue shadow-2xs h-9 px-5"
                render={<Link href="/about" />}
              >
                <span>Know More</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>

          {/* Center Area: Modern Office Architecture Rendering */}
          <div className="lg:col-span-5 relative">
            {/* Ambient glow */}
            <div className="absolute -inset-4 -z-10 bg-primary/5 rounded-3xl blur-2xl pointer-events-none" />
            <div data-motion="mediaReveal" className="relative w-full rounded-2xl overflow-hidden shadow-lg border border-border/60">
              {/* Stacked/layered two-image effect matching reference — upper wide shot + lower accent strip */}
              <div className="relative aspect-[16/9] w-full">
                <Image
                  src="/images/company/about-office.png"
                  alt="Saraswati Technologies Modern Enterprise Operations Facility"
                  fill
                  sizes="(max-width: 768px) 100vw, 500px"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/20 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Right Area: Verified Capability Metrics */}
          <div
            data-motion="staggerReveal"
            className="lg:col-span-3 flex lg:flex-col overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:pb-0 no-scrollbar"
          >
            {COMPANY_METRICS.map((metric) => {
              const Icon =
                metric.icon === "Award" ? Award : metric.icon === "Server" ? Server : Users

              return (
                <div
                  key={metric.label}
                  className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-border/80 shadow-xs hover:shadow-card hover:border-primary/20 transition-all duration-200 min-w-[215px] flex-1 lg:min-w-0 lg:flex-none shrink-0 snap-start"
                >
                  <BrandGlassIcon icon={<Icon className="size-full" />} size={42} />
                  <div>
                    <span className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight">
                      {metric.value}
                    </span>
                    <span className="block text-xs font-medium text-muted-foreground">
                      {metric.label}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Container>
    </section>
  )
}
