"use client"

import * as React from "react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { HelpCircle } from "lucide-react"

const FAQ_ITEMS = [
  {
    id: "faq-1",
    question: "What is the typical server provisioning turnaround time?",
    answer:
      "Standard cloud instances and on-premises remote access environments are typically configured, hardened, and handed over within 24 to 48 business hours after technical requirements and access credentials have been finalized with our engineering team.",
  },
  {
    id: "faq-2",
    question: "How do client teams connect to the provisioned SAP system?",
    answer:
      "Access is provided via high-performance encrypted SSL tunnels, secure RDP gateways, or direct SAP GUI connectivity using assigned user credentials. We optimize network routes to maintain low latency across India and international regions.",
  },
  {
    id: "faq-3",
    question: "What is included in the 24x7 Basis Technical Support?",
    answer:
      "Our Basis administrators provide round-the-clock infrastructure telemetry, OS maintenance, kernel upgrades, SPS patching, memory monitoring, dump investigation, and automated daily backup routines. We ensure continuous system availability and database integrity.",
  },
  {
    id: "faq-4",
    question: "Does Saraswati Technologies provide functional IMG configuration or training?",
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

export function ProductFaq() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-border/80 pb-3">
        <HelpCircle className="size-4 text-primary" />
        <h3 className="text-lg font-bold text-ink tracking-tight">
          Frequently Asked Questions
        </h3>
      </div>

      <Accordion className="w-full space-y-2">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem
            key={item.id}
            value={item.id}
            className="rounded-2xl border border-border/70 bg-white px-4 shadow-2xs"
          >
            <AccordionTrigger className="text-xs font-bold text-ink hover:no-underline hover:text-deep-blue py-3.5">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="text-xs text-muted-foreground leading-relaxed pb-3.5">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  )
}
