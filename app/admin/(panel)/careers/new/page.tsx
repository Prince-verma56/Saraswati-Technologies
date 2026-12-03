import type { Metadata } from "next"
import { CareersDisabled } from "@/components/admin/careers/careers-disabled"
import { JobEditor } from "@/components/admin/careers/job-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { todayIso } from "@/lib/server/services/editorial-shared"
import { readSystemSettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "New job listing" }

export default async function NewJobPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "careers.create")) return <AccessDenied what="job listing creation" />
  if (!(await readSystemSettings()).careersEnabled) return <CareersDisabled canEnable={can(admin, "system_settings.edit")} />
  return (
    <>
      <PageHeader title="New job listing" description="Creates a private draft." breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Careers", href: "/admin/careers" }, { label: "New" }]} />
      <JobEditor
        today={todayIso()}
        initial={{ title: "", slug: "", department: "", location: "", employmentType: "full_time", experience: "", description: "", responsibilities: [], requiredSkills: [], applicationInstructions: "", deadline: null }}
        meta={{ id: null, status: "draft", publishedSlug: null, publishedAt: null, updatedAt: null, updatedByName: null, hasUnpublishedChanges: false }}
        permissions={{ edit: can(admin, "careers.edit"), publish: can(admin, "careers.publish"), delete: false }}
      />
    </>
  )
}
