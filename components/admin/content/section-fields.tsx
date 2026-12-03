"use client"

import type { AnyField, ScalarField } from "@/lib/cms/fields"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Repeater, StringListEditor } from "../ui/list-editors"
import { MediaPicker } from "../ui/media-picker"

type Data = Record<string, unknown>

interface Common {
  errors: Record<string, string[]>
  media: Record<string, MediaSummary>
  onMedia: (asset: MediaSummary | null) => void
  canUpload: boolean
}

function emptyValue(field: ScalarField): unknown {
  if (field.kind === "toggle") return false
  if (field.kind === "image") return null
  return ""
}

function Scalar({ name, path, field, value, onChange, errors, media, onMedia, canUpload }: Common & { name: string; path: string; field: ScalarField; value: unknown; onChange: (value: unknown) => void }) {
  const error = errors[path]?.[0]
  switch (field.kind) {
    case "text":
      return <TextField label={field.label} value={String(value ?? "")} onValueChange={onChange} maxLength={field.max} showCounter={field.max <= 160} placeholder={field.placeholder} hint={field.help} error={error} requiredToPublish={field.required} name={name} />
    case "textarea":
      return <TextAreaField label={field.label} value={String(value ?? "")} onValueChange={onChange} maxLength={field.max} showCounter rows={field.rows} hint={field.help} error={error} requiredToPublish={field.required} name={name} />
    case "link":
      return (
        <TextField
          label={field.label}
          value={String(value ?? "")}
          onValueChange={onChange}
          maxLength={500}
          placeholder="/contact"
          hint={field.help ?? "A site path (/contact), anchor (#section), https:// link, mailto: or tel:."}
          error={error}
          requiredToPublish={field.required}
          spellCheck={false}
        />
      )
    case "toggle":
      return <SwitchField label={field.label} description={field.help} checked={Boolean(value)} onCheckedChange={onChange} error={error} />
    case "image": {
      const id = typeof value === "string" ? value : null
      return (
        <MediaPicker
          label={field.label}
          value={id}
          media={id ? media[id] ?? null : null}
          onChange={(next, asset) => {
            onMedia(asset)
            onChange(next)
          }}
          hint={field.help}
          error={error}
          requiredToPublish={field.required}
          canUpload={canUpload}
        />
      )
    }
  }
}

/**
 * Renders a section form from its CMS field definitions, so every managed
 * section gets consistent controls, limits and required-field hints.
 */
export function SectionFields({ fields, data, onChange, ...common }: Common & { fields: Record<string, AnyField>; data: Data; onChange: (data: Data) => void }) {
  const setField = (key: string) => (value: unknown) => onChange({ ...data, [key]: value })
  return (
    <div className="grid gap-5">
      {Object.entries(fields).map(([key, field]) => {
        if (field.kind === "stringList") {
          return (
            <StringListEditor
              key={key}
              label={field.label}
              itemLabel={field.itemLabel}
              items={(data[key] as string[]) ?? []}
              onChange={setField(key)}
              max={field.maxItems}
              maxLength={field.max}
              hint={field.help}
              error={common.errors[key]?.[0]}
              requiredToPublish={field.required}
            />
          )
        }
        if (field.kind === "list") {
          const items = (data[key] as Data[]) ?? []
          return (
            <Repeater
              key={key}
              label={field.label}
              itemLabel={field.itemLabel}
              items={items}
              max={field.maxItems}
              hint={field.help}
              requiredToPublish={field.required}
              error={common.errors[key]?.[0]}
              onChange={setField(key)}
              create={() => Object.fromEntries(Object.entries(field.fields).map(([childKey, child]) => [childKey, emptyValue(child)]))}
              render={(item, update, index) =>
                Object.entries(field.fields).map(([childKey, child]) => (
                  <Scalar
                    key={childKey}
                    name={`${key}.${index}.${childKey}`}
                    path={`${key}.${index}.${childKey}`}
                    field={child}
                    value={item[childKey]}
                    onChange={(value) => update({ [childKey]: value })}
                    {...common}
                  />
                ))
              }
            />
          )
        }
        return <Scalar key={key} name={key} path={key} field={field} value={data[key]} onChange={setField(key)} {...common} />
      })}
    </div>
  )
}
