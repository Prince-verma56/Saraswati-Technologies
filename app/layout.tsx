import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: {
    default: "Saraswati Technologies | Enterprise SAP Hosting & Cloud Infrastructure",
    template: "%s | Saraswati Technologies",
  },
  description:
    "Enterprise SAP hosting, remote server access, implementation, upgrades, and 24x7 managed technical support services.",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <SmoothScrollProvider enabled={false}>
          {/* Note: Smooth scroll disabled globally for stability during foundation phase; can be enabled on interactive pages */}
          <TooltipProvider delay={200}>
            {children}
            <Toaster position="top-right" richColors />
          </TooltipProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  )
}
