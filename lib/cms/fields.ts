import { z } from "zod"

/**
 * Typed field builders for structured page sections. Each field carries its
 * own Zod schema (drafts: types and lengths) plus the metadata the admin editor
 * needs to render a form. `required` is enforced only when publishing, so
 * incomplete work can be saved as a draft but never published.
 */

/** Internal paths, in-page anchors, https URLs, mailto: and tel: only. */
export function isSafeHref(value: string): boolean {
  if (value === "") return true
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true
  if (value.startsWith("#")) return /^#[\w-]+$/.test(value)
  if (/^mailto:[^\s<>"]+$/i.test(value)) return true
  if (/^tel:\+?[\d\s()-]{5,}$/i.test(value)) return true
  try {
    const url = new URL(value)
    return url.protocol === "https:"
  } catch {
    return false
  }
}

const hrefSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeHref, "Use a site path (/contact), an https:// link, mailto: or tel:.")

interface BaseField<T> {
  label: string
  help?: string
  required: boolean
  schema: z.ZodType<T>
}

export interface TextField extends BaseField<string> {
  kind: "text"
  max: number
  placeholder?: string
}
export interface TextareaField extends BaseField<string> {
  kind: "textarea"
  max: number
  rows: number
}
export interface LinkField extends BaseField<string> {
  kind: "link"
}
export interface ToggleField extends BaseField<boolean> {
  kind: "toggle"
}
/** Value: a media-library asset id, or a /public path used by the verified defaults. */
export interface ImageField extends BaseField<string | null> {
  kind: "image"
}
export type ScalarField = TextField | TextareaField | LinkField | ToggleField | ImageField

export interface StringListField extends BaseField<string[]> {
  kind: "stringList"
  itemLabel: string
  max: number
  maxItems: number
  minItems: number
}

export interface ListField<I extends Record<string, ScalarField> = Record<string, ScalarField>>
  extends BaseField<{ [K in keyof I]: FieldValue<I[K]> }[]> {
  kind: "list"
  itemLabel: string
  fields: I
  maxItems: number
  minItems: number
}

export type AnyField = ScalarField | StringListField | ListField
export type FieldValue<F> = F extends BaseField<infer T> ? T : never
export type FieldsValue<F extends Record<string, AnyField>> = { [K in keyof F]: FieldValue<F[K]> }

interface CommonOptions {
  required?: boolean
  help?: string
}

export const field = {
  text(label: string, options: CommonOptions & { max?: number; placeholder?: string } = {}): TextField {
    const max = options.max ?? 160
    return { kind: "text", label, max, required: options.required ?? false, help: options.help, placeholder: options.placeholder, schema: z.string().trim().max(max, `Use at most ${max} characters.`) }
  },
  textarea(label: string, options: CommonOptions & { max?: number; rows?: number } = {}): TextareaField {
    const max = options.max ?? 600
    return { kind: "textarea", label, max, rows: options.rows ?? 3, required: options.required ?? false, help: options.help, schema: z.string().trim().max(max, `Use at most ${max} characters.`) }
  },
  link(label: string, options: CommonOptions = {}): LinkField {
    return { kind: "link", label, required: options.required ?? false, help: options.help, schema: hrefSchema }
  },
  toggle(label: string, options: Omit<CommonOptions, "required"> = {}): ToggleField {
    return { kind: "toggle", label, required: false, help: options.help, schema: z.boolean() }
  },
  image(label: string, options: CommonOptions = {}): ImageField {
    return { kind: "image", label, required: options.required ?? false, help: options.help, schema: z.string().max(500).nullable() }
  },
  stringList(label: string, itemLabel: string, options: CommonOptions & { max?: number; maxItems?: number; minItems?: number } = {}): StringListField {
    const max = options.max ?? 200
    const maxItems = options.maxItems ?? 12
    return {
      kind: "stringList",
      label,
      itemLabel,
      max,
      maxItems,
      minItems: options.minItems ?? (options.required ? 1 : 0),
      required: options.required ?? false,
      help: options.help,
      schema: z.array(z.string().trim().max(max, `Use at most ${max} characters.`)).max(maxItems, `Add at most ${maxItems} items.`),
    }
  },
  list<I extends Record<string, ScalarField>>(
    label: string,
    itemLabel: string,
    fields: I,
    options: CommonOptions & { maxItems?: number; minItems?: number } = {}
  ): ListField<I> {
    const maxItems = options.maxItems ?? 12
    const itemSchema = z.object(Object.fromEntries(Object.entries(fields).map(([key, f]) => [key, f.schema]))) as unknown as z.ZodType<{
      [K in keyof I]: FieldValue<I[K]>
    }>
    return {
      kind: "list",
      label,
      itemLabel,
      fields,
      maxItems,
      minItems: options.minItems ?? (options.required ? 1 : 0),
      required: options.required ?? false,
      help: options.help,
      schema: z.array(itemSchema).max(maxItems, `Add at most ${maxItems} items.`),
    }
  },
}

export function buildSectionSchema<F extends Record<string, AnyField>>(fields: F): z.ZodType<FieldsValue<F>> {
  return z.object(Object.fromEntries(Object.entries(fields).map(([key, f]) => [key, f.schema]))) as unknown as z.ZodType<FieldsValue<F>>
}

function isEmptyValue(fieldDef: ScalarField, value: unknown): boolean {
  if (fieldDef.kind === "toggle") return false
  if (fieldDef.kind === "image") return !value
  return typeof value !== "string" || value.trim() === ""
}

/**
 * Publish-time completeness check. Returns field errors keyed by path
 * (`items.2.title`) for every required field left empty.
 */
export function validateRequired(fields: Record<string, AnyField>, data: Record<string, unknown>): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  for (const [key, def] of Object.entries(fields)) {
    const value = data[key]
    if (def.kind === "list") {
      const items = Array.isArray(value) ? (value as Record<string, unknown>[]) : []
      if (items.length < def.minItems) errors[key] = [`Add at least ${def.minItems} ${def.itemLabel.toLowerCase()}${def.minItems > 1 ? "s" : ""}.`]
      items.forEach((item, index) => {
        for (const [childKey, childDef] of Object.entries(def.fields)) {
          if (childDef.required && isEmptyValue(childDef, item?.[childKey])) {
            errors[`${key}.${index}.${childKey}`] = [`${childDef.label} is required.`]
          }
        }
      })
    } else if (def.kind === "stringList") {
      const items = Array.isArray(value) ? (value as string[]).filter((item) => item.trim() !== "") : []
      if (items.length < def.minItems) errors[key] = [`Add at least ${def.minItems} ${def.itemLabel.toLowerCase()}.`]
    } else if (def.required && isEmptyValue(def, value)) {
      errors[key] = [`${def.label} is required.`]
    }
  }
  return errors
}

/** Media references inside a section, for usage tracking. Keys are field paths. */
export function collectImageRefs(fields: Record<string, AnyField>, data: Record<string, unknown>): { path: string; value: string }[] {
  const refs: { path: string; value: string }[] = []
  for (const [key, def] of Object.entries(fields)) {
    const value = data[key]
    if (def.kind === "image" && typeof value === "string" && value) refs.push({ path: key, value })
    if (def.kind === "list" && Array.isArray(value)) {
      value.forEach((item: Record<string, unknown>, index) => {
        for (const [childKey, childDef] of Object.entries(def.fields)) {
          const childValue = item?.[childKey]
          if (childDef.kind === "image" && typeof childValue === "string" && childValue) refs.push({ path: `${key}.${index}.${childKey}`, value: childValue })
        }
      })
    }
  }
  return refs
}

/** Plain-text paragraphs: blank lines separate paragraphs. No HTML is ever rendered. */
export function toParagraphs(value: string): string[] {
  return value
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
