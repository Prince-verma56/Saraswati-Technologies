import { RouteTransition } from "@/components/animation/route-transition"

export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <RouteTransition>{children}</RouteTransition>
}
