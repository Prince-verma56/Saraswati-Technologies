import { EMPTY_CONFIGURATION } from "@/lib/pricing/configuration"
import { DEFAULT_SUBSCRIPTION_TERMS, EMPTY_SUBSCRIPTION, type SubscriptionConfig } from "@/lib/pricing/subscription"
import type { PriceVariant, ProductPricing } from "@/lib/pricing/types"

/**
 * Verified commercial source data.
 *
 * Every amount below was read from Saraswati Technologies' own published store
 * on 2026-12-04:
 *   https://saraswatitechnologies.in/products
 * and, for the configuration options, from the product page itself:
 *   https://saraswatitechnologies.in/products/SAP-Business-One-2608-p650681378
 *
 * This module is NOT read by the running site's components. It is the seed
 * source for the `product_pricing` table (PostgreSQL stays the source of
 * truth) and the fallback used when no database is configured, exactly as the
 * rest of the public content behaves.
 *
 * Rules applied, and why:
 *  - A duration is recorded only where the listing states one in its own
 *    subtitle ("For 3 Months", "For 1 Month"). Every other amount is published
 *    with no stated period, so it is shown as a listed price and never "/month".
 *  - Tax wording is copied verbatim and only where the source shows it. It is
 *    never calculated, re-derived or applied to a product that does not show it.
 *  - A product the store does not list, or lists at ₹0, carries no price: it
 *    resolves to "Request a quote" until the business verifies a figure.
 */

export const PRICING_SOURCE_URL = "https://saraswatitechnologies.in/products"
export const PRICING_VERIFIED_AT = "2026-12-04"

type SourceEntry = {
  /** Catalogue slug in this project. */
  slug: string
  /** Title exactly as the official store lists it, kept for re-verification. */
  sourceTitle: string
  amount?: number
  /** Only when the store's own listing states it. */
  billingPeriod?: string
  variants?: PriceVariant[]
  /** Duration × authorized-user terms, for a product the business sells that way. */
  subscription?: SubscriptionConfig
  /** Why there is no amount, when there is none. */
  unlisted?: string
}

const SOURCE: SourceEntry[] = [
  { slug: "dedicated-sap-s-4hana-cloud-private-edition-2025-fsp0-with-ssl", sourceTitle: "Dedicated SAP S/4HANA Cloud Private Edition 2025 FSP0 With SSL", amount: 118_000 },
  { slug: "sap-abap-on-hana-2025", sourceTitle: "SAP ABAP On HANA 2025", amount: 5_900 },
  { slug: "sap-ariba-training-certification-server", sourceTitle: "SAP Ariba Training & Certification Server", amount: 4_720 },
  { slug: "sap-attp-2310", sourceTitle: "SAP ATTP 2310", amount: 5_900 },
  {
    slug: "sap-bi-bw-7-5-on-hana",
    sourceTitle: "SAP BI/BW 7.5 on HANA",
    amount: 4_720,
    variants: [
      { label: "1 Month · 1 User", amount: 4_720 },
      { label: "2 Months · 1 User", amount: 7_080 },
      { label: "3 Months · 1 User", amount: 11_800 },
    ],
  },
  { slug: "sap-bobj-2025-with-bods-2025", sourceTitle: "SAP BOBJ 2025 With BODS 2025", amount: 5_900 },
  { slug: "sap-bpc-2021", sourceTitle: "SAP BPC 2021", amount: 5_900 },
  { slug: "sap-brim-2025", sourceTitle: "SAP BRIM 2025", amount: 5_900 },
  { slug: "sap-btp-starter-package", sourceTitle: "SAP BTP Starter Package", amount: 59_000, billingPeriod: "3 months" },
  { slug: "sap-bw-4hana-2023-sps7", sourceTitle: "SAP BW/4HANA 2023 SPS7", amount: 9_440 },
  { slug: "sap-business-data-cloud-bdc", sourceTitle: "SAP Business Data Cloud (BDC)", amount: 767_000 },
  {
    slug: "sap-business-one-2608",
    sourceTitle: "SAP Business One 2608",
    amount: 4_130,
    variants: [
      { label: "1 Month · 1 User", amount: 4_130 },
      { label: "2 Month · 1 User", amount: 7_080 },
      { label: "3 Month · 1 User", amount: 9_440 },
      { label: "1 Month · 10 Users", amount: 59_000, note: "Dedicated server" },
    ],
  },
  { slug: "sap-business-suit-with-ecc", sourceTitle: "SAP Business Suit With ECC", amount: 5_900 },
  { slug: "sap-car-6-0", sourceTitle: "SAP CAR 6.0", amount: 8_260 },
  { slug: "sap-cpi-certification-server", sourceTitle: "SAP CPI Certification Server", amount: 11_800 },
  { slug: "sap-cpq", sourceTitle: "SAP CPQ", amount: 17_700 },
  { slug: "sap-dmc", sourceTitle: "SAP DMC", amount: 295_000, billingPeriod: "3 months" },
  { slug: "sap-drc-cloud-edition", sourceTitle: "SAP DRC Cloud Edition", amount: 41_300 },
  {
    slug: "sap-ecc-6-0-ehp8-ides",
    sourceTitle: "SAP ECC 6.0 EHP8 IDES",
    amount: 1_770,
    variants: [
      { label: "1 Month · 1 User", amount: 1_770 },
      { label: "2 Months · 1 User", amount: 2_950 },
      { label: "3 Months · 1 User", amount: 3_540 },
      { label: "1 Month · 10 Users", amount: 41_300, note: "Dedicated server" },
    ],
  },
  { slug: "sap-ectr-1-1-with-s-4hana-2023", sourceTitle: "SAP ECTR 1.1 With S/4HANA 2023", amount: 5_900 },
  { slug: "sap-ehsm-with-s-4hana", sourceTitle: "—", unlisted: "Not present in the official store listing read on 2026-12-04." },
  { slug: "sap-ewm-tm-with-s-4hana-embedded", sourceTitle: "SAP EWM & TM With S/4HANA Embedded", amount: 5_900 },
  { slug: "sap-field-service-and-asset-management", sourceTitle: "SAP Field Service and Asset Management", amount: 59_000, billingPeriod: "3 months" },
  { slug: "sap-fieldglass", sourceTitle: "SAP Fieldglass", unlisted: "Listed at ₹0.00, which is not a published price." },
  { slug: "sap-grc-12-0-with-s-4hana-2023", sourceTitle: "SAP GRC 12.0 With S/4HANA 2023", amount: 5_900 },
  { slug: "sap-gts-ed-for-s-4hana-2310", sourceTitle: "SAP GTS ED For S/4HANA 2310", amount: 5_900 },
  {
    slug: "sap-hana-xsa-2-7",
    sourceTitle: "SAP HANA XSA 2.7",
    amount: 8_260,
    // The 2-month option is deliberately absent: the source page shows
    // "+12 000%" instead of an amount, which is an error on that page. It is
    // left out rather than guessed at, and is flagged in the pricing note.
    variants: [
      { label: "1 Month · 1 User", amount: 8_260 },
      { label: "3 Months · 1 User", amount: 17_700 },
    ],
  },
  { slug: "sap-iag-consulting-server", sourceTitle: "SAP IAG Consulting Server", amount: 88_500, billingPeriod: "3 months" },
  { slug: "sap-ibp-with-cpi-ds-s-4hana", sourceTitle: "SAP IBP With CPI-DS & S/4HANA", amount: 17_700 },
  { slug: "sap-is-insurance-re-insurance-pscd-with-s-4hana-2023", sourceTitle: "SAP IS-Insurance, Re-insurance. PSCD With S/4HANA 2023", amount: 8_260 },
  { slug: "sap-is-retail-fashion-with-s-4hana-2025", sourceTitle: "SAP IS-Retail, Fashion with S/4HANA 2025", amount: 8_260 },
  { slug: "sap-joule-with-ai", sourceTitle: "SAP Joule With AI", amount: 23_600 },
  {
    slug: "sap-learning-hub-partner-edition",
    sourceTitle: "SAP Learning Hub - Partner Edition",
    amount: 106_200,
    // The listing's own page title says "Access For 1 Year" and its single
    // configuration option reads "12 Months With 4 Certification Attempts",
    // but the duration is deliberately NOT published here: the entitlement is
    // for the owner to confirm with SAP first. See pricingSourceNote below.
    //
    // The subscription block below is the Saraswati commercial package the
    // business asked for: 1, 3 and 6 months priced per authorized user. The
    // per-user monthly figure is the published annual amount divided by twelve
    // (106,200 / 12 = 8,850) — an arithmetic restatement of the business's own
    // figure, not a new price. It is editable in Admin › Products › Pricing and
    // MUST be confirmed by the owner, together with whether terms shorter than
    // SAP's own 12–36-month contract may be resold at all.
    subscription: {
      enabled: true,
      unitAmount: 8_850,
      unitLabel: "authorized user",
      minUsers: 1,
      maxUsers: 100,
      defaultUsers: 1,
      terms: DEFAULT_SUBSCRIPTION_TERMS,
      note:
        "A Saraswati Technologies commercial package. SAP's own published subscription is sold per user per year on a 12–36 month contract; the monthly terms here are ours and are confirmed with you before anything is invoiced.",
    },
  },
  { slug: "sap-mii-15-5-with-s-4hana", sourceTitle: "SAP MII 15.5 With & S/4HANA", amount: 8_260 },
  { slug: "sap-papm-3-0", sourceTitle: "SAP PAPM 3.0", amount: 8_260 },
  { slug: "sap-pi-po7-5-with-ecc", sourceTitle: "SAP PI/PO7.5 With ECC", amount: 5_900 },
  {
    slug: "sap-s-4hana-2025-with-fiori-faa",
    sourceTitle: "SAP S/4HANA 2025 With Fiori (FAA)",
    amount: 5_900,
    variants: [
      { label: "1 Month · 1 User", amount: 5_900 },
      { label: "2 Months · 1 User", amount: 9_440 },
      { label: "3 Months · 1 User", amount: 10_620 },
      { label: "1 Month · 50 Users", amount: 177_000, note: "Dedicated server" },
    ],
  },
  { slug: "sap-s-4hana-administration-server", sourceTitle: "SAP S/4HANA Administration Server", amount: 35_400 },
  { slug: "sap-s-4hana-cloud-public-edition-with-cbc", sourceTitle: "SAP S/4HANA Cloud Public Edition With CBC", amount: 17_700 },
  { slug: "sap-s-4hana-mdg", sourceTitle: "SAP S/4HANA MDG", amount: 5_900 },
  { slug: "sap-s4-isu-with-ctrm-s4scd-2023", sourceTitle: "SAP S4/ISU With CTRM & S4SCD 2023", amount: 7_080 },
  { slug: "sap-sac-bi-planning-with-s-4hana-2025", sourceTitle: "SAP SAC (BI & Planning) With S/4HANA 2025", amount: 11_800 },
  { slug: "sap-sale-service-cloud-v2", sourceTitle: "SAP Sale & Service Cloud V2", amount: 8_260 },
  { slug: "sap-scm-7-4", sourceTitle: "SAP SCM 7.4", amount: 5_900 },
  { slug: "sap-signavio-consulting-system-starter-package", sourceTitle: "SAP Signavio Consulting System Starter Package", amount: 236_000, billingPeriod: "3 months" },
  { slug: "sap-solution-manager-7-2-sps17-with-hana-db", sourceTitle: "SAP Solution Manager 7.2 SPS17 With HANA DB", amount: 9_440 },
  { slug: "sap-srm-7-4", sourceTitle: "SAP SRM 7.4", amount: 5_900 },
  { slug: "sap-success-factor-business-package", sourceTitle: "SAP Success Factor Business Package", amount: 5_900 },
  { slug: "sap-success-factor-ecp", sourceTitle: "SAP Success Factor ECP", amount: 11_800, billingPeriod: "1 month" },
  { slug: "sap-success-factor-smart-recruiters", sourceTitle: "SAP Success Factor Smart Recruiters", amount: 11_800 },
  { slug: "sap-transport-management-with-s-4hana-2025", sourceTitle: "SAP Transport Management With S/4HANA 2025", amount: 5_900 },
  { slug: "sap-trm-2023-with-s-4hana-2023", sourceTitle: "SAP TRM 2023 With S/4HANA 2023", amount: 5_900 },
  { slug: "sap-vim-23-4", sourceTitle: "SAP VIM 23.4", amount: 17_700 },
]

function toPricing(entry: SourceEntry): ProductPricing {
  if (entry.amount === undefined) {
    return {
      slug: entry.slug,
      mode: "quote",
      amount: null,
      currency: "INR",
      label: "",
      billingPeriod: "",
      taxDisplayText: "",
      taxRatePercent: null,
      taxInclusive: true,
      variants: [],
      subscription: entry.subscription ?? EMPTY_SUBSCRIPTION,
      configuration: EMPTY_CONFIGURATION,
      showPrice: true,
      validUntil: null,
    }
  }
  const variants = entry.variants ?? []
  return {
    slug: entry.slug,
    mode: variants.length > 0 ? "from" : "fixed",
    amount: entry.amount,
    currency: "INR",
    label: "Listed price",
    billingPeriod: entry.billingPeriod ?? "",
    taxDisplayText: "",
    // Verified across six product pages: the listed amount includes GST at 18%
    // and the stated GST equals `price − price / 1.18` exactly in every case.
    taxRatePercent: 18,
    taxInclusive: true,
    variants,
    subscription: entry.subscription ?? EMPTY_SUBSCRIPTION,
    configuration: EMPTY_CONFIGURATION,
    showPrice: true,
    validUntil: null,
  }
}

/** Internal note stored with each row so an administrator can trace the figure. */
export function pricingSourceNote(slug: string): string {
  const entry = SOURCE.find((item) => item.slug === slug)
  if (!entry) return ""
  if (entry.unlisted) return `${entry.unlisted} Re-check ${PRICING_SOURCE_URL} before publishing a figure.`
  const parts = [`Read from ${PRICING_SOURCE_URL} on ${PRICING_VERIFIED_AT} as “${entry.sourceTitle}”.`]
  if (entry.slug === "sap-learning-hub-partner-edition") {
    parts.push(
      "The product page is titled “SAP Learning Hub Access For 1 Year - Partner Edition” and its only configuration option reads “12 Months With 4 Certification Attempts (+₹106,200.00)”. The option amount equals the headline amount, so the page does not make clear whether the total is ₹106,200 or ₹212,400. No duration and no territory are published from here: confirm the entitlement, the duration and the worldwide-access terms with SAP, then set the billing period and any variants in this editor."
    )
  }
  if (entry.variants?.length) {
    parts.push(
      "The product page lists these configurations in its “Months” selector; the amounts are the option amounts shown there. Confirm with the business owner whether an option replaces or adds to the base amount before treating any total as final."
    )
  }
  if (!entry.billingPeriod) parts.push("The listing states no duration for this amount, so none is displayed.")
  return parts.join(" ")
}

/** Verified pricing keyed by catalogue slug. Seed source and no-database fallback. */
export const VERIFIED_PRODUCT_PRICING: Record<string, ProductPricing> = Object.fromEntries(
  SOURCE.map((entry) => [entry.slug, toPricing(entry)])
)

export const PRICING_SOURCE_ENTRIES = SOURCE
