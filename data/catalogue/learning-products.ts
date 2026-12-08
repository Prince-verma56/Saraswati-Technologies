/**
 * SAP Learning Hub — an enablement subscription, not a hosted SAP system.
 *
 * Everything in this file is transcribed from SAP's own SAP Learning Hub
 * information page (sap.com/india/training-certification/learning-hub.html),
 * read on 2026-12-08. Nothing is paraphrased into a claim the page does not
 * make, and nothing from Saraswati's infrastructure offering is carried over:
 * this product has no Basis administration, no backups, no firewall, no remote
 * SAP GUI and no uptime SLA, and the specification sheet must not imply it has.
 *
 * The regional figure the page displays (INR 138,492 per user per year) is
 * deliberately NOT recorded here. Pricing comes from `product_pricing`, which
 * an administrator controls, so no amount read off a vendor page is ever
 * published as Saraswati's own.
 */

/** Catalogue slugs that are learning/enablement subscriptions. */
export const LEARNING_PRODUCT_SLUGS = new Set(["sap-learning-hub-partner-edition"])

export const isLearningProduct = (slug: string) => LEARNING_PRODUCT_SLUGS.has(slug)

export interface LearningFeature {
  /** Lucide icon name resolved by the component, so this file stays data-only. */
  icon: "sessions" | "practice" | "certification" | "analytics" | "portfolio" | "languages"
  label: string
  value: string
  detail: string
}

/**
 * The feature groups the official page lists under "Included", "Works with",
 * "Metric" and "Supported languages".
 */
export const LEARNING_HUB_FEATURES: LearningFeature[] = [
  {
    icon: "sessions",
    label: "Live learning",
    value: "Expert-led live sessions",
    detail:
      "Expert-led live sessions covering deep dives and preparations, so teams stay current with the latest SAP solution skills.",
  },
  {
    icon: "practice",
    label: "Practice",
    value: "Hands-on practice systems",
    detail: "Access to hands-on practice systems for experimenting with SAP solutions.",
  },
  {
    icon: "certification",
    label: "Certification",
    value: "Four exam attempts a year",
    detail:
      "Four SAP certification exam attempts per year, with access to enablement and assessment to keep certifications valid.",
  },
  {
    icon: "analytics",
    label: "Analytics",
    value: "Learning analytics",
    detail: "Learning analytics capabilities that support individual progress and team-level learning management.",
  },
  {
    icon: "portfolio",
    label: "Coverage",
    value: "Entire SAP product portfolio",
    detail: "Learning content works with the entire SAP product portfolio rather than a single solution.",
  },
  {
    icon: "languages",
    label: "Languages",
    value: "Nine supported languages",
    detail: "English, French, German, Spanish, Brazilian Portuguese, Chinese, Japanese, Korean and Russian.",
  },
]

/** Exactly the nine languages the official page lists, in its own order. */
export const LEARNING_HUB_LANGUAGES = [
  "English",
  "French",
  "German",
  "Spanish",
  "Brazilian Portuguese",
  "Chinese",
  "Japanese",
  "Korean",
  "Russian",
] as const

/**
 * Who it is for and how it is metered, in the page's own terms. A "user" is an
 * individual authorized to access the cloud service — a named entitlement, not
 * a count of people signed in at the same time.
 */
export const LEARNING_HUB_OVERVIEW =
  "SAP Learning Hub helps organisations keep their teams up to date with the latest SAP solution skills through expert-led learning sessions, hands-on practice environments, certification opportunities and learning analytics."

export const LEARNING_HUB_METRIC =
  "Licensed per user. SAP defines a user as any individual authorised to access the cloud service — a named entitlement, not a count of people signed in at once."

/**
 * SAP's own published commercial terms, shown as reference and clearly
 * attributed. Saraswati's package is quoted separately and never presented as
 * these terms.
 */
export const LEARNING_HUB_OFFICIAL_TERMS = [
  "SAP prices the service per user, per year, in blocks of one user.",
  "SAP's published contract duration is between 12 and 36 months, with auto-renewal.",
  "SAP supports payment by invoice in all countries; credit-card availability depends on the country.",
] as const

/** Replaces the infrastructure scope note, which does not apply to learning. */
export const LEARNING_HUB_SCOPE =
  "Scope: learning access and certification enablement. This is a subscription to SAP's learning service — it is not SAP hosting, remote server access or Basis administration, and no system is provisioned with it."
