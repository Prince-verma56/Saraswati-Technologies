import Link from "next/link"
import { BriefcaseBusiness } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState, surface } from "../ui/primitives"

export function CareersDisabled({ canEnable }: { canEnable: boolean }) {
  return (
    <div className={`${surface} mx-auto mt-6 max-w-lg`}>
      <EmptyState
        icon={<BriefcaseBusiness className="size-5" />}
        title="The Careers module is switched off"
        description="Job listings and the public /careers page are disabled. A Super Admin can enable the module in System Settings."
        action={
          canEnable ? (
            <Button className="rounded-lg" render={<Link href="/admin/settings/system" />}>
              Open System Settings
            </Button>
          ) : undefined
        }
      />
    </div>
  )
}
