import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ShieldCheck, Cloud, Zap, HardDrive, ArrowRight } from "lucide-react"
import { BrandGlassIcon } from "@/components/media/brand-glass-icon"

export function HostingServicesSection() {
  return (
    <section className="w-full py-14 sm:py-20 bg-background" id="services">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: 3D Floating Glass SAP Infrastructure Artwork */}
          <div className="lg:col-span-5 relative order-2 lg:order-1">
            {/* Ambient Background Aura */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 w-80 h-80 bg-primary/12 rounded-full blur-3xl pointer-events-none" />

            <div className="relative mx-auto max-w-[460px] lg:max-w-none flex items-start justify-center">
              <div data-motion="mediaReveal" className="relative aspect-[4/3] w-full max-w-[400px] lg:max-w-full transition-transform duration-500 hover:scale-[1.02] drop-shadow-xl">
                <Image
                  src="/images/services/services-sap-glass.png"
                  alt="3D Floating Layered Glass SAP Cloud Infrastructure Architecture"
                  fill
                  sizes="(max-width: 768px) 100vw, 460px"
                  className="object-contain object-center"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Service Highlights & Enterprise Features */}
          <div className="lg:col-span-7 space-y-6 order-1 lg:order-2 text-left">
            <div>
              <div className="inline-flex items-center gap-2 mb-3">
                <span className="text-xs font-bold tracking-widest text-primary uppercase">
                  Our Services
                </span>
              </div>
              <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-[2rem] lg:text-[2.25rem] font-bold text-ink tracking-tight leading-tight">
                Reliable SAP Hosting &amp; Managed Services
              </h2>
              <p className="text-sm sm:text-[15px] text-body mt-3 leading-relaxed max-w-xl">
                End-to-end SAP infrastructure management, proactive basis administration,
                and high-performance remote access engineered for uninterrupted business continuity.
              </p>
            </div>

            {/* 4 Feature Cards — horizontal snap scroll on mobile, 4-col grid on sm+ */}
            <div
              data-motion="staggerReveal"
              className="flex sm:grid sm:grid-cols-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory gap-3 pt-1 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 no-scrollbar"
            >
              {([
                {
                  Icon: Cloud,
                  color: "blue",
                  title: "High Availability",
                  desc: "Enterprise uptime targets with automated failover safeguards.",
                },
                {
                  Icon: ShieldCheck,
                  color: "indigo",
                  title: "Enterprise Security",
                  desc: "Encrypted SSL access, strict network isolation & security policies.",
                },
                {
                  Icon: Zap,
                  color: "purple",
                  title: "Performance at Scale",
                  desc: "High-speed NVMe storage tuned for SAP memory-intensive loads.",
                },
                {
                  Icon: HardDrive,
                  color: "indigo",
                  title: "Backup & Recovery",
                  desc: "Automated snapshot routines ensuring reliable disaster recovery.",
                },
              ]).map(({ Icon, color, title, desc }) => (
                <div
                  key={title}
                  className="flex flex-col gap-2.5 p-4 rounded-2xl bg-white border border-border/70 shadow-xs hover:shadow-card hover:border-primary/30 transition-all duration-200 group w-[68vw] max-w-[230px] sm:w-auto shrink-0 snap-start"
                >
                  <BrandGlassIcon icon={<Icon className="size-full" />} color={color} size={40} />
                  <h3 className="text-[11.5px] font-bold text-ink leading-snug">{title}</h3>
                  <p className="text-[10.5px] text-muted-foreground leading-snug">{desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 rounded-full border-border/80 bg-white text-xs font-semibold hover:border-primary/40 hover:text-deep-blue shadow-2xs h-9 px-5"
                render={<Link href="/services" />}
              >
                <span>Learn More About Our Services</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
