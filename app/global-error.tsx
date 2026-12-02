"use client"

import "./globals.css"

/**
 * Last-resort boundary when the root layout itself fails. Renders its own
 * document; styling comes from the global stylesheet only.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-background px-5 text-center text-foreground">
        <title>Something went wrong | Saraswati Technologies</title>
        <main className="max-w-lg">
          <p className="text-eyebrow text-primary">Saraswati Technologies</p>
          <h1 className="text-section mt-4 text-ink">The site hit an unexpected problem</h1>
          <p className="text-lead mt-4 text-body">Please try again. If it continues, call +91-701-462-1884 or email support@saraswatitechnologies.in.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-8 inline-flex h-12 items-center rounded-full bg-ink px-7 text-sm font-bold text-white hover:bg-primary"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
