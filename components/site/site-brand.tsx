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
        sizes="(max-width: 400px) 168px, (max-width: 640px) 194px, (max-width: 1024px) 248px, (max-width: 1440px) 252px, 316px"
        className="site-brand-logo h-[38px] w-[168px] object-cover object-center transition-opacity duration-200 group-hover:opacity-85 min-[401px]:h-[44px] min-[401px]:w-[194px] sm:h-[52px] sm:w-[248px] lg:h-[56px] lg:w-[252px] min-[1441px]:h-[64px] min-[1441px]:w-[316px]"
      />
    </Link>
  )
}
