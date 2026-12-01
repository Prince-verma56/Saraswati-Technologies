import Image from "next/image"
import { Container } from "@/components/layout/container"
import { TRUSTED_PARTNERS } from "@/data/mock/homepage-data"
import { cn } from "@/lib/utils"

export function TrustStrip() {
  return (
    <section className="w-full pt-2 pb-6 sm:pb-8 relative z-20" aria-label="Technology & Infrastructure Partners">
      <Container fluid className="px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20 max-w-[1680px] mx-auto">
        <div className="w-full flex flex-col lg:flex-row items-center justify-between gap-5 sm:gap-6 py-4 sm:py-5 px-6 sm:px-8 lg:px-10 rounded-2xl border border-border/80 bg-white/90 shadow-card backdrop-blur-md">
          {/* Label */}
          <div data-motion="softReveal" className="flex items-center gap-3.5 shrink-0">
            <span className="text-xs sm:text-sm font-bold text-ink tracking-tight whitespace-nowrap">
              Trusted By Business Enterprises Worldwide
            </span>
            <span className="hidden lg:inline text-border/80 font-light text-lg">|</span>
          </div>

          {/* Technology Logos - Visually balanced and normalized */}
          <div data-motion="staggerReveal" className="flex-1 w-full flex flex-wrap items-center justify-around sm:justify-evenly gap-5 sm:gap-6 lg:gap-8 xl:gap-10">
            {TRUSTED_PARTNERS.map((partner) => (
              <div
                key={partner.name}
                className="group flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity duration-200 h-9 sm:h-10"
              >
                <Image
                  src={partner.logoUrl}
                  alt={partner.alt}
                  width={partner.width}
                  height={partner.height}
                  unoptimized
                  className={cn(
                    "w-auto object-contain transition-transform duration-200 group-hover:scale-105",
                    // Google Cloud has a wide aspect ratio (250x89) and smaller typography,
                    // so it requires higher height to balance optically with SAP & AWS
                    partner.name === "Google Cloud"
                      ? "h-8 sm:h-9 lg:h-9.5"
                      : partner.name === "Microsoft Azure"
                      ? "h-7 sm:h-8 lg:h-8.5"
                      : partner.name === "AWS"
                      ? "h-7 sm:h-8 lg:h-8.5"
                      : partner.name === "SAP"
                      ? "h-7 sm:h-8 lg:h-8.5"
                      : "h-6 sm:h-7 lg:h-7.5"
                  )}
                />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
