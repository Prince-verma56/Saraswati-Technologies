"use client"

import * as React from "react"
import { Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { updateCompanySettingsAction, updateSystemSettingsAction } from "@/app/admin/_actions/settings"
import { SOCIAL_PLATFORMS, type CompanySettings, type SocialPlatform, type SystemSettings } from "@/lib/admin/validation/settings"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { useUnsavedChangesWarning } from "../editorial/publish-panel"
import { FormError, SelectField, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Repeater } from "../ui/list-editors"
import { MediaPicker } from "../ui/media-picker"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

const PLATFORM_LABELS: Record<SocialPlatform, string> = { linkedin: "LinkedIn", youtube: "YouTube", x: "X (Twitter)", facebook: "Facebook", instagram: "Instagram" }

function SaveBar({ dirty, pending, canEdit, onReset }: { dirty: boolean; pending: boolean; canEdit: boolean; onReset: () => void }) {
  if (!canEdit) return <p className="text-[13px] text-muted-foreground">You can view these settings but not change them.</p>
  return (
    <div className="sticky bottom-4 z-10 flex items-center justify-end gap-2 rounded-xl border border-[#e3e8f2] bg-white/95 p-3 shadow-[0_10px_30px_-12px_rgba(16,43,117,0.25)] backdrop-blur">
      {dirty && <span className="mr-auto text-[13px] font-medium text-amber-800">Unsaved changes</span>}
      <Button type="button" variant="ghost" className="rounded-lg" disabled={!dirty || pending} onClick={onReset}>
        Cancel
      </Button>
      <Button type="submit" className="rounded-lg" disabled={!dirty || pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save changes
      </Button>
    </div>
  )
}

/**
 * Company information and contact details share one validated document; each
 * screen edits its own fields and submits the whole document with the version
 * it was loaded at, so concurrent edits are detected instead of overwritten.
 */
export function CompanySettingsForm({ mode, initial, version, media: initialMedia, canEdit, canUpload }: { mode: "company" | "contact"; initial: CompanySettings; version: number; media: Record<string, MediaSummary>; canEdit: boolean; canUpload: boolean }) {
  const [values, setValues] = React.useState(initial)
  const [media, setMedia] = React.useState(initialMedia)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)
  const set = <K extends keyof CompanySettings>(key: K) => (value: CompanySettings[K]) => setValues((current) => ({ ...current, [key]: value }))
  const error = (key: string) => fieldErrors[key]?.[0]

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => updateCompanySettingsAction({ data: values, version }))
      }}
      className="space-y-6"
    >
      <FormError message={formError} />
      <fieldset disabled={!canEdit || pending} className="space-y-6">
        {mode === "company" ? (
          <>
            <Panel title="Identity">
              <div className="grid gap-5 md:grid-cols-2">
                <TextField label="Company name" value={values.companyName} onValueChange={set("companyName")} maxLength={120} error={error("companyName")} required />
                <TextField label="Descriptor" value={values.descriptor} onValueChange={set("descriptor")} maxLength={120} error={error("descriptor")} hint="Short line used next to the name." />
                <TextField label="Founded (year)" value={values.foundedYear} onValueChange={set("foundedYear")} maxLength={4} inputMode="numeric" error={error("foundedYear")} />
                <div className="hidden md:block" />
                <MediaPicker
                  label="Primary logo"
                  value={values.logo}
                  media={values.logo ? media[values.logo] ?? null : null}
                  onChange={(id, asset) => {
                    if (asset) setMedia((map) => ({ ...map, [asset.id]: asset }))
                    set("logo")(id)
                  }}
                  category="company"
                  canUpload={canUpload}
                  error={error("logo")}
                />
                <MediaPicker
                  label="Secondary logo (optional)"
                  value={values.secondaryLogo}
                  media={values.secondaryLogo ? media[values.secondaryLogo] ?? null : null}
                  onChange={(id, asset) => {
                    if (asset) setMedia((map) => ({ ...map, [asset.id]: asset }))
                    set("secondaryLogo")(id)
                  }}
                  category="company"
                  canUpload={canUpload}
                  hint="For dark backgrounds, if a variant exists."
                />
              </div>
            </Panel>
            <Panel title="Descriptions">
              <div className="grid gap-5">
                <TextAreaField label="Short description" value={values.shortDescription} onValueChange={set("shortDescription")} maxLength={300} showCounter rows={2} error={error("shortDescription")} hint="Shown in the footer." />
                <TextAreaField label="Full description" value={values.fullDescription} onValueChange={set("fullDescription")} maxLength={2000} rows={5} error={error("fullDescription")} hint="Optional longer company description for future use." />
              </div>
            </Panel>
            <Panel title="Footer">
              <div className="grid gap-5">
                <TextField label="Copyright line" value={values.footerCopyright} onValueChange={set("footerCopyright")} maxLength={160} error={error("footerCopyright")} />
                <Repeater
                  label="Legal links"
                  itemLabel="Link"
                  items={values.legalLinks}
                  max={8}
                  onChange={set("legalLinks")}
                  create={() => ({ label: "", href: "/policies/" })}
                  render={(item, update, index) => (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Label" value={item.label} onValueChange={(label) => update({ label })} maxLength={60} error={error(`legalLinks.${index}.label`)} />
                      <TextField label="Destination" value={item.href} onValueChange={(href) => update({ href })} maxLength={300} error={error(`legalLinks.${index}.href`)} />
                    </div>
                  )}
                />
              </div>
            </Panel>
          </>
        ) : (
          <>
            <Panel title="Address & hours">
              <div className="grid gap-5">
                <TextAreaField label="Physical address" value={values.address} onValueChange={set("address")} maxLength={300} rows={2} error={error("address")} required />
                <TextField label="Business hours" value={values.businessHours} onValueChange={set("businessHours")} maxLength={80} error={error("businessHours")} required hint="E.g. 24X7X365 Operations" />
              </div>
            </Panel>
            <Panel title="Phone & e-mail" description="Used in the footer, contact page, call-to-action banners and mobile menu.">
              <div className="grid gap-5 md:grid-cols-2">
                <TextField label="Primary phone" value={values.primaryPhone} onValueChange={set("primaryPhone")} maxLength={30} inputMode="tel" error={error("primaryPhone")} required />
                <TextField label="Secondary phone" value={values.secondaryPhone} onValueChange={set("secondaryPhone")} maxLength={30} inputMode="tel" error={error("secondaryPhone")} />
                <TextField label="Support e-mail" type="email" value={values.supportEmail} onValueChange={set("supportEmail")} maxLength={254} error={error("supportEmail")} required className="md:col-span-2" />
              </div>
            </Panel>
            <Panel title="WhatsApp">
              <div className="grid gap-5">
                <TextField label="WhatsApp number" value={values.whatsappNumber} onValueChange={set("whatsappNumber")} maxLength={15} inputMode="numeric" error={error("whatsappNumber")} hint="International format, digits only (country code first), e.g. 917014621884." />
                <SwitchField
                  label="This WhatsApp number is verified"
                  description="The WhatsApp button and footer link only appear when this is on."
                  checked={values.whatsappVerified}
                  onCheckedChange={set("whatsappVerified")}
                />
              </div>
            </Panel>
            <Panel title="Social media">
              <Repeater
                label="Profiles"
                itemLabel="Profile"
                items={values.socialLinks}
                max={8}
                onChange={set("socialLinks")}
                create={() => ({ platform: "linkedin" as SocialPlatform, url: "https://" })}
                render={(item, update, index) => (
                  <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                    <SelectField label="Platform" value={item.platform} onValueChange={(platform) => update({ platform: platform as SocialPlatform })} options={SOCIAL_PLATFORMS.map((value) => ({ value, label: PLATFORM_LABELS[value] }))} />
                    <TextField label="Profile URL" value={item.url} onValueChange={(url) => update({ url })} maxLength={300} error={error(`socialLinks.${index}.url`)} />
                  </div>
                )}
              />
            </Panel>
          </>
        )}
      </fieldset>
      <SaveBar dirty={dirty} pending={pending} canEdit={canEdit} onReset={() => setValues(initial)} />
    </form>
  )
}

export function SystemSettingsForm({ initial, version, canEdit }: { initial: SystemSettings; version: number; canEdit: boolean }) {
  const [values, setValues] = React.useState(initial)
  const { run, pending, formError } = useAdminAction()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => updateSystemSettingsAction({ data: values, version }))
      }}
      className="space-y-6"
    >
      <FormError message={formError} />
      <Panel title="Modules">
        <fieldset disabled={!canEdit || pending} className="divide-y divide-[#edf1f7]">
          <div className="pb-4">
            <SwitchField
              label="Careers"
              description="Enables job listings in the admin and the public /careers page. Off by default because no verified job content exists yet."
              checked={values.careersEnabled}
              onCheckedChange={(careersEnabled) => setValues((current) => ({ ...current, careersEnabled }))}
            />
          </div>
          <div className="pt-4">
            <SwitchField
              label="Accept website enquiries"
              description="When off, the contact form politely asks visitors to call or e-mail instead. Use only during incidents."
              checked={values.enquiriesEnabled}
              onCheckedChange={(enquiriesEnabled) => setValues((current) => ({ ...current, enquiriesEnabled }))}
            />
          </div>
        </fieldset>
      </Panel>
      <SaveBar dirty={dirty} pending={pending} canEdit={canEdit} onReset={() => setValues(initial)} />
    </form>
  )
}
