import { WhatsAppMark } from "./whatsapp-mark"

/**
 * Floating quick action to start a WhatsApp chat with the support line.
 * The link comes from Company Settings and is omitted when no verified
 * WhatsApp number is configured.
 */
export function WhatsAppFab({ href }: { href: string | null }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Saraswati Technologies on WhatsApp (opens in a new tab)"
      data-analytics-id="global.whatsapp"
      data-analytics-label="WhatsApp"
      className="whatsapp-fab group fixed bottom-5 right-5 z-40 flex h-14 items-center rounded-full bg-[#25D366] pl-4 pr-4 text-white shadow-[0_16px_36px_-12px_rgba(37,211,102,0.7)] outline-none transition-[padding,box-shadow,transform] duration-500 hover:-translate-y-0.5 hover:pr-5 focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 sm:bottom-6 sm:right-6"
    >
      <span aria-hidden="true" className="whatsapp-fab-ring absolute inset-0 rounded-full" />
      <WhatsAppMark className="relative size-6 shrink-0" />
      <span className="relative grid grid-cols-[0fr] transition-[grid-template-columns] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]">
        <span className="overflow-hidden whitespace-nowrap text-sm font-bold">
          <span className="pl-2.5">Chat with us</span>
        </span>
      </span>
    </a>
  )
}
