import type { z } from "zod"
import { buildSectionSchema, type AnyField, type FieldsValue } from "./fields"

export interface SectionDefinition<K extends string = string, F extends Record<string, AnyField> = Record<string, AnyField>> {
  key: K
  label: string
  description: string
  /** Locked sections are always visible and keep their position (e.g. the hero). */
  locked: boolean
  fields: F
  /** The verified copy currently shipped in the handcrafted components. */
  defaults: FieldsValue<F>
  schema: z.ZodType<FieldsValue<F>>
}

export function defineSection<const K extends string, F extends Record<string, AnyField>>(definition: {
  key: K
  label: string
  description: string
  locked?: boolean
  fields: F
  defaults: FieldsValue<F>
}): SectionDefinition<K, F> {
  return { ...definition, locked: definition.locked ?? false, schema: buildSectionSchema(definition.fields) }
}

export type PageKind = "structured" | "policy"

export interface PageDefinition<S extends readonly SectionDefinition[] = readonly SectionDefinition[]> {
  key: string
  title: string
  route: string
  group: "Main pages" | "Listings" | "Legal"
  description: string
  kind: PageKind
  /**
   * Existing handcrafted routes stay live with their verified defaults when
   * there is no published CMS content. New routes (industries) only exist once
   * published.
   */
  liveWithoutPublish: boolean
  sections: S
}

export function definePage<const S extends readonly SectionDefinition[]>(definition: PageDefinition<S>): PageDefinition<S> {
  return definition
}

type SectionByKey<S extends readonly SectionDefinition[], K> = Extract<S[number], { key: K }>

export interface ResolvedSection<T> {
  visible: boolean
  data: T
}

/** Fully typed content of one page, as consumed by the public components. */
export type PageContent<P extends PageDefinition> = {
  order: P["sections"][number]["key"][]
  sections: {
    [K in P["sections"][number]["key"]]: ResolvedSection<FieldsValue<SectionByKey<P["sections"], K>["fields"]>>
  }
}

export function defaultPageContent<P extends PageDefinition>(page: P): PageContent<P> {
  const sections = Object.fromEntries(page.sections.map((section) => [section.key, { visible: true, data: section.defaults }]))
  return { order: page.sections.map((section) => section.key), sections } as PageContent<P>
}
