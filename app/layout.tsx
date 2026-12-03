import type { Metadata } from "next"
import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider"
import { CommerceProvider } from "@/components/providers/commerce-provider"
import { SiteIntro, siteIntroGateScript } from "@/components/site/site-intro"

/** Body and UI text: highly legible, neutral, excellent at small sizes. */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
})

/** Headings: crisp geometric display face that matches the approved concept. */
const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  metadataBase: new URL("https://saraswati-technologies.vercel.app"),
  title: {
    default: "Saraswati Technologies | Enterprise SAP Hosting & Cloud Infrastructure",
    template: "%s | Saraswati Technologies",
  },
  description:
    "Enterprise SAP hosting, remote server access, implementation, upgrades, and 24x7 managed technical support services.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Saraswati Technologies",
    title: "Saraswati Technologies | Enterprise SAP Hosting & Cloud Managed Services",
    description:
      "Enterprise SAP hosting, remote access, and 24x7 managed technical Basis support.",
    images: [
      {
        url: "/images/hero/saraswati-technologies-social-preview.jpg",
        width: 1200,
        height: 630,
        alt: "SAP cloud hosting environment from the Saraswati Technologies homepage video",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Saraswati Technologies | Enterprise SAP Hosting",
    description:
      "Enterprise SAP hosting, remote access, and 24x7 managed technical Basis support.",
    images: ["/images/hero/saraswati-technologies-social-preview.jpg"],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${plusJakartaSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Decides before first paint whether the first-visit brand entrance shows. */}
        <script dangerouslySetInnerHTML={{ __html: siteIntroGateScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-background text-foreground"
      >
        <SiteIntro />
        <SmoothScrollProvider enabled={true}>
          <TooltipProvider delay={200}>
            <CommerceProvider>
              {children}
              <Toaster position="bottom-left" />
            </CommerceProvider>
          </TooltipProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  )
}
