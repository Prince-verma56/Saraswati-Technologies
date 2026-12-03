"use client"

import * as React from "react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const FAQ_ITEMS = [
  {
    id: "faq-1",
    question: "How quickly is a server provisioned?",
    answer:
      "Standard cloud instances and on-premises remote access environments are typically configured, hardened, and handed over within 24 to 48 business hours after technical requirements and access credentials have been finalized with our engineering team.",
  },
  {
    id: "faq-2",
    question: "How do our teams connect to the system?",
    answer:
      "Access is provided via high-performance encrypted SSL tunnels, secure RDP gateways, or direct SAP GUI connectivity using assigned user credentials. We optimize network routes to maintain low latency across India and international regions.",
  },
  {
    id: "faq-3",
    question: "What does 24x7 Basis support include?",
    answer:
      "Our Basis administrators provide round-the-clock infrastructure telemetry, OS maintenance, kernel upgrades, SPS patching, memory monitoring, dump investigation, and automated daily backup routines. We ensure continuous system availability and database integrity.",
  },
  {
    id: "faq-4",
    question: "Do you provide functional IMG configuration or training?",
    answer:
      "No. Saraswati Technologies specializes strictly in technical infrastructure, server hosting, and Basis administration. We do not provide end-user software training, functional IMG customization, or business process consulting.",
  },
  {
    id: "faq-5",
    question: "How are licensing and billing handled?",
    answer:
      "All systems operate in accordance with SAP Non-Commercial Licensing (NCL) guidelines. Our fees cover dedicated server hosting, compute power, and technical Basis engineering support. Invoices are billed in INR with 18% GST applicable.",
  },
]

/** Minimal FAQ: short questions on hairline dividers; answers open in place. */
export function ProductFaq() {
  return (
    <section aria-labelledby="faq-heading" data-motion="softReveal" className="px-1 sm:px-2">
      <p className="text-eyebrow text-primary">FAQ</p>
      <h2 id="faq-heading" className="mt-2 text-xl font-bold tracking-[-0.02em] text-ink sm:text-[1.375rem]">
        Common questions
      </h2>

      <Accordion className="mt-4 border-y border-[#e2e9f7]">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id} className="border-[#e2e9f7]">
            <AccordionTrigger className="py-4 text-left text-[14px] font-semibold text-ink hover:text-primary hover:no-underline">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="pb-4 pr-6 text-[13px] leading-relaxed text-body/80">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
