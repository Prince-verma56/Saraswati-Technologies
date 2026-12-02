import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"

const QUICK_LINKS = [
  { label: "Solutions", href: "/solutions" },
  { label: "Services", href: "/services" },
  { label: "Product catalogue", href: "/products" },
  { label: "Contact support", href: "/contact" },
]

/**
 * Branded 404. The "0" is a glass portal holding a floating SAP database render;
 * the entrance is pure CSS (staggered rise, portal scale-in) so it works without
 * JavaScript and respects reduced motion through the global media query.
 */
export function NotFoundView() {
  return (
    <section className="relative isolate flex min-h-[78vh] items-center overflow-hidden py-20 sm:py-24" aria-labelledby="not-found-heading">
      <div aria-hidden="true" className="nf-grid absolute inset-0 -z-10" />
      <div aria-hidden="true" className="absolute left-1/2 top-1/3 -z-10 size-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.14),rgba(115,86,245,0.06)_55%,transparent)]" />

      <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-5 text-center">
        <p className="nf-rise text-eyebrow flex items-center gap-2.5 text-primary" style={{ animationDelay: "0.05s" }}>
          Error 404 · Route not provisioned
        </p>

        <div className="nf-rise mt-6 flex items-center justify-center font-extrabold leading-none tracking-[-0.06em] text-[clamp(6.5rem,4rem+14vw,13rem)]" style={{ animationDelay: "0.12s" }} aria-hidden="true">
          <span className="nf-digit">4</span>
          <span className="nf-portal relative mx-[0.04em] inline-flex aspect-square w-[0.86em] items-center justify-center rounded-full">
            <span className="nf-portal-ring absolute inset-0 rounded-full" />
            <span className="nf-float relative block size-[78%]">
              <Image
                src="/images/generated/products/sap-hana.png"
                alt=""
                fill
                sizes="200px"
                className="object-contain drop-shadow-[0_22px_22px_rgba(16,43,117,0.3)]"
              />
            </span>
          </span>
          <span className="nf-digit">4</span>
        </div>

        <h1 id="not-found-heading" className="nf-rise text-section mt-4 text-ink" style={{ animationDelay: "0.22s" }}>
          This page isn&apos;t part of our landscape
        </h1>
        <p className="nf-rise text-lead mt-4 max-w-xl text-body" style={{ animationDelay: "0.3s" }}>
          The address may have changed when we rebuilt the site, or the link is mistyped. Everything you need is still a click away.
        </p>

        <div className="nf-rise mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "0.38s" }}>
          <Link
            href="/"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-bold text-white shadow-[0_14px_30px_-14px_rgba(17,26,58,0.8)] transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-primary"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
            Return home
          </Link>
          <Link
            href="/products"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-white px-7 text-sm font-semibold text-ink transition-[border-color,color,transform] duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
          >
            Explore products
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
          </Link>
        </div>

        <nav aria-label="Popular destinations" className="nf-rise mt-12 w-full border-t border-ink/10 pt-6" style={{ animationDelay: "0.46s" }}>
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm">
            {QUICK_LINKS.map((link) => (
              <li key={link.href}>
                <LineLink href={link.href} className="font-medium text-body transition-colors hover:text-primary">
                  {link.label}
                </LineLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  )
}
