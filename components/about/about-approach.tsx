import * as React from "react"
import Image from "next/image"
import { Container } from "@/components/layout/container"

/**
 * How an engagement runs, described only in terms of work the company
 * publishes: sizing an environment, provisioning it, configuring access,
 * administering it and supporting it around the clock.
 */
const STEPS = [
  { title: "Assess the requirement", text: "We start from the systems you need to run — modules, release, user concurrency and the data you expect to hold." },
  { title: "Identify the environment", text: "Cloud or on-premises, shared or dedicated, sized to that workload rather than to a package tier." },
  { title: "Provision and configure access", text: "The landscape is built and SSL-secured access to SAP GUI and Fiori is configured for your team." },
  { title: "Administer the landscape", text: "Basis administration takes over: kernel and support-package maintenance, monitoring, transports and backups." },
  { title: "Support it around the clock", text: "The Rajasthan operations desk stays on the system for as long as you run it." },
]

export function AboutApproach() {
  return (
    <section className="section-y bg-background" aria-labelledby="about-approach-heading">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <p data-motion="softReveal" className="text-eyebrow text-primary">
              Our approach
            </p>
            <h2 id="about-approach-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
              How an SAP environment reaches your team
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.2" className="text-lead mt-5 text-body">
              Five steps, in the order they actually happen. Every one of them is infrastructure or technical support work — functional consulting and training are deliberately outside our scope.
            </p>
            <div data-motion="clipReveal" className="relative mt-9 hidden aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-brand-mist lg:block">
              <Image
                src="/images/experience/performance-tuning.webp"
                alt="Engineer tuning a hosted SAP system"
                fill
                sizes="40vw"
                className="object-cover"
              />
            </div>
          </div>

          <ol data-motion="staggerReveal" data-motion-children="slideIn" className="lg:col-span-7 lg:pt-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative grid grid-cols-[3rem_minmax(0,1fr)] gap-x-5 pb-8 last:pb-0 sm:grid-cols-[3.5rem_minmax(0,1fr)]">
                {/* Connecting rule between the step markers. */}
                {index < STEPS.length - 1 && (
                  <span aria-hidden="true" className="absolute left-[1.375rem] top-11 bottom-0 w-px bg-gradient-to-b from-primary/35 to-ink/8 sm:left-[1.625rem]" />
                )}
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-full border border-primary/20 bg-white font-mono text-[13px] font-bold text-primary shadow-[0_8px_20px_-14px_rgba(16,43,117,0.5)] sm:size-[3.25rem]"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="pt-2">
                  <h3 className="text-subsection text-ink">{step.title}</h3>
                  <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-body/85">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}
