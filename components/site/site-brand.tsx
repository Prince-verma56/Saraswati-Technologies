import Link from "next/link"
import Image from "next/image"

interface SiteBrandProps {
  className?: string
  onClick?: () => void
}

/**
 * Official Saraswati Technologies logo lockup.
 */
export function SiteBrand({ className, onClick }: SiteBrandProps) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={`group inline-flex items-center select-none rounded-lg px-0.5 py-1 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${className || ""}`}
      aria-label="Saraswati Technologies - Return to homepage"
    >
      <Image
        src="/logos/SaraswatiTechLogo.png"
        alt=""
        width={2172}
        height={724}
        loading="eager"
        sizes="(max-width: 640px) 184px, (max-width: 1024px) 220px, 256px"
        className="h-[34px] w-[148px] object-cover object-center transition-opacity duration-200 group-hover:opacity-85 sm:h-[46px] sm:w-[220px] lg:h-[52px] lg:w-[256px]"
      />
    </Link>
  )
}
