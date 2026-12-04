"use client"

import * as React from "react"
import { AlertTriangle, Eye, EyeOff, Save, ShieldCheck } from "lucide-react"
import { updateBusinessIdentityAction } from "@/app/admin/_actions/settings"
import {
  publicBusinessIdentity,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_HELP,
  VERIFICATION_STATUS_LABELS,
  type BusinessIdentity,
  type VerificationStatus,
} from "@/lib/admin/validation/business-identity"
import { Button } from "@/components/ui/button"
import { FormError, SelectField, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Badge, Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

const STATUS_TONE: Record<VerificationStatus, "neutral" | "green" | "amber"> = {
  unverified: "neutral",
  verified_internally: "green",
  needs_review: "amber",
}

export function BusinessIdentityForm({
  initial,
  version,
  canEdit,
  canManage,
  updatedAt,
  updatedByName,
}: {
  initial: BusinessIdentity
  version: number
  canEdit: boolean
  canManage: boolean
  updatedAt: string | null
  updatedByName: string | null
}) {
  const [values, setValues] = React.useState<BusinessIdentity>(initial)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  const live = publicBusinessIdentity(values)

  const set = <K extends keyof BusinessIdentity>(key: K) => (value: BusinessIdentity[K]) => setValues((current) => ({ ...current, [key]: value }))

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-6">
        <FormError message={formError} />

        <Panel
          title="Registration identifiers"
          description="Enter them exactly as they appear on the registration certificates. Nothing here is shown publicly on its own."
        >
          <div className="grid gap-5">
            <TextField
              label="GSTIN"
              value={values.gstin}
              onValueChange={set("gstin")}
              maxLength={15}
              error={fieldErrors.gstin?.[0]}
              hint="15 characters. The first two digits are the state code — 08 is Rajasthan."
              className="font-mono"
            />
            <TextField
              label="Udyam registration number"
              value={values.udyamNumber}
              onValueChange={set("udyamNumber")}
              maxLength={30}
              error={fieldErrors.udyamNumber?.[0]}
              hint="The MSME registration identifier, e.g. UDYAM-RJ-15-0023962."
              className="font-mono"
            />
            <TextField
              label="SAP Partner Profile URL"
              value={values.sapPartnerProfileUrl}
              onValueChange={set("sapPartnerProfileUrl")}
              maxLength={300}
              error={fieldErrors.sapPartnerProfileUrl?.[0]}
              hint="Linked from the About page as plain text. It is not presented as a certification badge, and it does not state a partner tier."
            />
          </div>
        </Panel>

        <Panel
          title="Internal review"
          description="This is Saraswati Technologies checking its own documents. It is not confirmation by any government portal, and the site never claims that it is."
        >
          <div className="grid gap-5">
            <SelectField
              label="Verification status"
              value={values.verificationStatus}
              onValueChange={(value) => set("verificationStatus")(value as VerificationStatus)}
              options={VERIFICATION_STATUSES.map((status) => ({ value: status, label: VERIFICATION_STATUS_LABELS[status] }))}
              hint={VERIFICATION_STATUS_HELP[values.verificationStatus]}
              error={fieldErrors.verificationStatus?.[0]}
              disabled={!canManage}
            />
            <TextField
              label="Last verified on"
              type="date"
              value={values.lastVerifiedAt ?? ""}
              onValueChange={(value) => set("lastVerifiedAt")(value === "" ? null : value)}
              error={fieldErrors.lastVerifiedAt?.[0]}
              hint="The date someone compared these numbers with the certificates."
            />
            <TextAreaField
              label="Internal note"
              value={values.verificationNote}
              onValueChange={set("verificationNote")}
              maxLength={500}
              rows={3}
              error={fieldErrors.verificationNote?.[0]}
              hint="Never shown on the public site and never written to the audit trail. Record who checked what, and against which document."
            />
          </div>
        </Panel>

        <Panel title="Public visibility" description="Each switch only takes effect once the status above is “Verified internally”.">
          <div className="grid gap-5">
            <SwitchField
              label="Show the GSTIN publicly"
              description="Appears in the footer, in the About company-details block and on the contact page."
              checked={values.gstinPublic}
              onCheckedChange={set("gstinPublic")}
              disabled={!canManage}
              error={fieldErrors.gstinPublic?.[0]}
            />
            <SwitchField
              label="Show the Udyam number publicly"
              description="Appears in the same places as the GSTIN."
              checked={values.udyamPublic}
              onCheckedChange={set("udyamPublic")}
              disabled={!canManage}
              error={fieldErrors.udyamPublic?.[0]}
            />
          </div>
          {!canManage && (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-[#fbe3b6] bg-[#fff6e6] px-3.5 py-3 text-[12.5px] text-[#9a5b00]">
              <AlertTriangle aria-hidden="true" className="mt-px size-4 shrink-0" />
              You can correct these details, but publishing them needs the “Manage business registration” permission.
            </p>
          )}
        </Panel>
      </fieldset>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <Panel title="What the public site shows">
          <div className="space-y-4">
            <Badge tone={STATUS_TONE[values.verificationStatus]}>{VERIFICATION_STATUS_LABELS[values.verificationStatus]}</Badge>

            {live.hasPublishedIdentifiers ? (
              <dl className="space-y-2.5 rounded-xl border border-[#dde5f3] bg-[linear-gradient(145deg,#ffffff,#f3f7ff)] px-4 py-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#8f9ab0]">Business registration</p>
                {live.gstin && (
                  <div>
                    <dt className="text-[11.5px] text-muted-foreground">GSTIN</dt>
                    <dd className="font-mono text-[13px] font-semibold text-ink">{live.gstin}</dd>
                  </div>
                )}
                {live.udyamNumber && (
                  <div>
                    <dt className="text-[11.5px] text-muted-foreground">Udyam registration</dt>
                    <dd className="font-mono text-[13px] font-semibold text-ink">{live.udyamNumber}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="flex items-start gap-2 rounded-xl border border-[#e4e9f2] bg-[#fbfcfe] px-4 py-3.5 text-[12.5px] text-muted-foreground">
                <EyeOff aria-hidden="true" className="mt-px size-4 shrink-0" />
                Nothing is published. The footer, About page and contact page show no registration block at all.
              </p>
            )}

            <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="mt-px size-3.5 shrink-0 text-primary" />
              The public block is labelled “Business registration”. It never says these numbers have been verified by a government portal.
            </p>

            {updatedAt && (
              <p className="border-t border-[#edf1f7] pt-3 text-[11.5px] text-muted-foreground">
                Last saved {new Date(updatedAt).toLocaleString("en-IN")}
                {updatedByName ? ` by ${updatedByName}` : ""}.
              </p>
            )}

            <Button
              className="w-full rounded-lg"
              disabled={!canEdit || pending || !dirty}
              onClick={() => void run(() => updateBusinessIdentityAction({ data: values, version }))}
            >
              {live.hasPublishedIdentifiers ? <Eye className="size-4" /> : <Save className="size-4" />}
              {dirty ? "Save" : "Saved"}
            </Button>
          </div>
        </Panel>
      </aside>
    </div>
  )
}
