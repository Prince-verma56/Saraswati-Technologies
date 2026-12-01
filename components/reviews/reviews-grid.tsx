import * as React from "react"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Quote, MapPin, CheckCircle2 } from "lucide-react"

const TESTIMONIALS = [
  {
    id: "sun-metallics",
    quote:
      "Saraswati Technologies has delivered exceptional SAP server hosting stability for our manufacturing operations. Their 24x7 Basis support ensures our production workflows run without interruption, and their rapid response during critical batch periods has been outstanding.",
    author: "Ajay Lalgarhia",
    role: "Director",
    company: "Sun Metallics & Alloys Pvt. Ltd.",
    location: "Mumbai, India",
    engagement: "Dedicated SAP On-Premises Hosting & 24x7 Basis Support",
    initials: "AL",
  },
  {
    id: "enfogen",
    quote:
      "Managing complex SAP ERP environments across multiple time zones requires an infrastructure partner that is truly responsive around the clock. Saraswati Technologies provides the low-latency remote access and prompt database administration our international team depends on daily.",
    author: "Faraz Moshin",
    role: "CEO",
    company: "Enfogen Consulting",
    location: "London, UK",
    engagement: "Multi-User SAP Cloud Remote Access & Landscape Governance",
    initials: "FM",
  },
  {
    id: "noblq",
    quote:
      "Their deep technical understanding of SAP Basis and kernel maintenance sets them apart. When configuring high-availability environments and database sizing, the Saraswati engineering team provides practical, prompt, and technically precise execution.",
    author: "Gireesh Tophakhane",
    role: "Vice President",
    company: "NoblQ",
    location: "Enterprise SAP Practice",
    engagement: "SAP HANA Infrastructure Sizing & Technical Administration",
    initials: "GT",
  },
  {
    id: "logigogo",
    quote:
      "Consistent system uptime and reliable daily backup routines are non-negotiable for supply chain and logistics consulting. Saraswati Technologies gives our consultants reliable access to modern SAP S/4HANA environments whenever and wherever they need it.",
    author: "Oritra Banerjee",
    role: "SAP Head",
    company: "Logigogo Consulting",
    location: "Supply Chain & Logistics",
    engagement: "SAP S/4HANA Remote Server Environments & Backup DR",
    initials: "OB",
  },
  {
    id: "sapocom",
    quote:
      "We value their honesty and technical rigor. They make their scope boundaries crystal clear, execute Basis administration flawlessly, and always deliver on their provisioning timelines. Highly recommended for any serious SAP consultancy.",
    author: "Anurag Goel",
    role: "CEO",
    company: "SAPOCOM Technologies",
    location: "Technology Solutions",
    engagement: "Managed Basis Administration & Fast Provisioning",
    initials: "AG",
  },
  {
    id: "pax-identity",
    quote:
      "A dependable technology partner that understands enterprise security and remote network isolation. The SSL access gateway provided by Saraswati Technologies makes remote collaboration smooth and securely segregated.",
    author: "Manoj Kumar",
    role: "Director",
    company: "Pax Identity Limited",
    location: "Enterprise Security",
    engagement: "Encrypted Remote Access & Network Hardening",
    initials: "MK",
  },
  {
    id: "tcube-ai",
    quote:
      "Their Rajasthan engineering desk is always reachable. Whenever we require specialized landscape adjustments or system refreshes, their certified engineers jump in immediately and resolve it without endless ticket bureaucracy.",
    author: "Rajesh Gupta",
    role: "CEO",
    company: "Tcube.AI",
    location: "Artificial Intelligence & Analytics",
    engagement: "24x7 NOC Telemetry & Landscape Refresh Support",
    initials: "RG",
  },
  {
    id: "in2it",
    quote:
      "Collaborating with Saraswati Technologies has streamlined our infrastructure overhead. Their adherence to SAP NCL guidelines and transparent commercial structure makes them a trusted partner in enterprise infrastructure.",
    author: "Enterprise Practice Leadership",
    role: "SAP Systems Division",
    company: "In2IT Technologies",
    location: "Noida, India",
    engagement: "Enterprise SAP Server Access & Performance Sizing",
    initials: "IT",
  },
]

export function ReviewsGrid() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div data-motion="staggerReveal" className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.id}
              className="p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-[border-color,box-shadow] flex flex-col justify-between text-left space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                    <Quote className="size-5" />
                  </div>
                  <Badge variant="outline" className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border-emerald-200 gap-1">
                    <CheckCircle2 className="size-3" />
                    Verified Client Engagement
                  </Badge>
                </div>

                <p className="text-xs sm:text-sm text-ink leading-relaxed italic">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-border/60 flex items-center gap-3.5">
                <div className="size-11 rounded-full bg-surface-soft border border-border text-primary font-bold text-xs flex items-center justify-center shrink-0">
                  {t.initials}
                </div>
                <div className="space-y-0.5 text-xs">
                  <h4 className="font-bold text-ink">{t.author}</h4>
                  <p className="text-muted-foreground text-[11px]">
                    {t.role}, <span className="font-semibold text-ink">{t.company}</span>
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground pt-0.5">
                    <MapPin className="size-3 text-primary shrink-0" />
                    <span>{t.location}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
