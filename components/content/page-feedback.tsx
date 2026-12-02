import HelpfulRating from "@/components/kokonutui/helpful-rating"
import { cn } from "@/lib/utils"

type PageFeedbackProps = {
  question?: string
  className?: string
}

/** Contextual, transient page feedback for informational pages. */
export function PageFeedback({
  question = "Was this information helpful?",
  className,
}: PageFeedbackProps) {
  return (
    <section
      aria-label="Page helpfulness rating"
      data-motion="softReveal"
      className={cn(
        "w-full min-w-0 border-y border-border/60 bg-[radial-gradient(ellipse_at_50%_0%,rgba(23,107,255,0.07),transparent_62%)] px-3 py-6 sm:px-4 sm:py-7",
        className,
      )}
    >
      <div className="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-border/80 bg-white shadow-card lg:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)]">
        <div className="flex min-w-0 flex-col justify-center px-5 py-5 sm:px-8 sm:py-6">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Page feedback
          </p>
          <h2 className="mt-3 max-w-[15ch] text-xl font-semibold leading-tight tracking-[-0.03em] text-ink sm:mt-3 sm:text-2xl">
            Help us make this page more useful.
          </h2>
          <p className="mt-2 max-w-md text-[13px] leading-5 text-muted-foreground sm:mt-3 sm:text-base sm:leading-6">
            Tell us how clear and helpful this overview was. You can choose a reason or leave a short note.
          </p>
        </div>
        <HelpfulRating
          question={question}
          className="w-full max-w-none min-w-0 rounded-none border-0 border-t border-border/70 bg-surface-soft/35 p-3 shadow-none sm:p-5 lg:border-l lg:border-t-0"
        />
      </div>
    </section>
  )
}
