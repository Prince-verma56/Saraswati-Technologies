"use client"

import * as React from "react"
import { isLearningProduct } from "@/data/catalogue/learning-products"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

interface FaqItem {
  id: string
  question: string
  answer: string
}

/**
 * Learning Hub answers its own questions. Every one of the hosting answers
 * below describes a provisioned server, which a learning subscription is not,
 * so showing them on that page would contradict the specification sheet.
 */
const LEARNING_FAQ_ITEMS: FaqItem[] = [
  {
    id: "learn-1",
    question: "Is a SAP system provisioned with this subscription?",
    answer:
      "No. SAP Learning Hub is a subscription to SAP's learning and enablement service. It gives your team expert-led sessions, hands-on practice systems inside SAP's own environment, certification attempts and learning analytics. It does not include a hosted SAP server, remote SAP GUI access or Basis administration — those are separate Saraswati Technologies offerings.",
  },
  {
    id: "learn-2",
    question: "How is access counted?",
    answer:
      "Per authorised user. SAP defines a user as any individual authorised to access the cloud service, so you buy one entitlement per named person rather than a pool of simultaneous sessions. Adding people later is a change to the subscription, not an extra login on an existing one.",
  },
  {
    id: "learn-3",
    question: "What does the certification entitlement cover?",
    answer:
      "SAP's published entitlement is four SAP certification exam attempts per year, together with access to enablement and assessment resources to help keep certifications valid.",
  },
  {
    id: "learn-4",
    question: "Which languages is the content available in?",
    answer:
      "SAP lists nine: English, French, German, Spanish, Brazilian Portuguese, Chinese, Japanese, Korean and Russian.",
  },
  {
    id: "learn-5",
    question: "How do the monthly terms relate to SAP's own contract?",
    answer:
      "SAP publishes this service per user per year, on a contract between 12 and 36 months with auto-renewal. The 1, 3 and 6-month terms shown on this page are a Saraswati Technologies commercial package, not SAP contract durations. Our team confirms the term, the entitlement and the final figure with you before anything is invoiced.",
  },
]

const FAQ_ITEMS: FaqItem[] = [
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
export function ProductFaq({ slug }: { slug?: string } = {}) {
  const items = slug && isLearningProduct(slug) ? LEARNING_FAQ_ITEMS : FAQ_ITEMS
  return (
    <section aria-labelledby="faq-heading" data-motion="softReveal" className="px-1 sm:px-2">
      <p className="text-eyebrow text-primary">FAQ</p>
      <h2 id="faq-heading" className="mt-2 text-xl font-bold tracking-[-0.02em] text-ink sm:text-[1.375rem]">
        Common questions
      </h2>

      <Accordion className="mt-4 border-y border-[#e2e9f7]">
        {items.map((item) => (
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
