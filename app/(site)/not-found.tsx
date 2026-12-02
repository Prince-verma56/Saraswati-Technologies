import { NotFoundView } from "@/components/feedback/not-found-view"

/** `notFound()` inside site routes (e.g. an unknown product slug) keeps the site chrome. */
export default function SiteNotFound() {
  return <NotFoundView />
}
