import Link from "next/link"

interface SiteBrandProps {
  className?: string
  onClick?: () => void
}

/**
 * Official Saraswati Technologies brand emblem and typographic lockup.
 * Matches the approved enterprise visual reference in `approved-homepage-reference.webp`.
 */
export function SiteBrand({ className, onClick }: SiteBrandProps) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={`group inline-flex items-center gap-3 select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg py-1 px-0.5 transition-opacity ${className || ""}`}
      aria-label="Saraswati Technologies - Return to homepage"
    >
      {/* Brand Emblem */}
      <div className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-[#176BFF] via-[#102B75] to-[#7356F5] text-white shadow-xs group-hover:scale-105 transition-transform">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-5 h-5"
          aria-hidden="true"
        >
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </div>

      {/* Brand Typographic Identity */}
      <div className="flex flex-col text-left">
        <span className="text-[15px] sm:text-[16px] font-bold text-ink tracking-tight leading-none group-hover:text-deep-blue transition-colors">
          Saraswati Technologies
        </span>
        <span className="text-[10px] sm:text-[11px] font-medium text-muted-foreground tracking-tight leading-tight mt-0.5">
          SAP Hosting &amp; Cloud Managed Services
        </span>
      </div>
    </Link>
  )
}
