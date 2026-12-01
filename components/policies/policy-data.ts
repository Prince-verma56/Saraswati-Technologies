export interface PolicyDoc {
  slug: string
  title: string
  subtitle: string
  effectiveDate: string
  sections: {
    heading: string
    paragraphs: string[]
  }[]
}

export const POLICIES: Record<string, PolicyDoc> = {
  "privacy-policy": {
    slug: "privacy-policy",
    title: "Privacy Policy",
    subtitle: "How Saraswati Technologies collects, safeguards, and processes organization data.",
    effectiveDate: "January 2026",
    sections: [
      {
        heading: "1. Information We Collect",
        paragraphs: [
          "Saraswati Technologies collects technical and business contact information submitted during server configuration, quotation scoping, and account setup. This includes full names, corporate email addresses, phone numbers, organization names, GSTIN identifiers, and system sizing specifications.",
          "We do not collect sensitive personal financial instruments directly; invoicing is handled via formal GST proforma documents and secure banking transfers.",
        ],
      },
      {
        heading: "2. Operational Use of Data",
        paragraphs: [
          "Your data is used solely to provision dedicated SAP server instances, configure SSL remote access gateways, deliver 24x7 Basis incident alerts, and administer official corporate billing.",
          "We maintain a strict non-disclosure policy. We will never sell, rent, lease, or distribute your corporate contact details or server architecture specifications to third-party commercial marketing entities.",
        ],
      },
      {
        heading: "3. Server Credentials & Remote Access Security",
        paragraphs: [
          "User credentials, SAP GUI configuration profiles, and SSL access certificates are generated in an encrypted vault and dispatched exclusively to designated technical contacts.",
          "Network telemetry recorded by our Rajasthan NOC facility is utilized solely for system performance tuning, dump prevention, and security anomaly detection.",
        ],
      },
      {
        heading: "4. Contact Information",
        paragraphs: [
          "For privacy questions, access requests, or credential revocations, please contact our administrative desk at support@saraswatitechnologies.in or write to: Saraswati Technologies, RV-2, Ridhi Sidhi Enclave, Phase 1, Behind Ridhi Sidhi Mall, Sri Ganganagar, Rajasthan 335001, India.",
        ],
      },
    ],
  },
  "terms-and-conditions": {
    slug: "terms-and-conditions",
    title: "Terms & Conditions",
    subtitle: "General operational agreement governing Saraswati Technologies infrastructure services.",
    effectiveDate: "January 2026",
    sections: [
      {
        heading: "1. Nature of Services",
        paragraphs: [
          "Saraswati Technologies provides remote SAP server hosting, dedicated on-premises infrastructure, and technical Basis administration. Our scope is strictly limited to infrastructure stability, operating system maintenance, kernel patching, and database integrity.",
        ],
      },
      {
        heading: "2. Client Obligations & Acceptable Use",
        paragraphs: [
          "Clients must utilize provisioned remote servers solely for legitimate development, testing, practice, demonstration, or internal operational workflows in accordance with applicable laws.",
          "Clients agree not to share gateway credentials externally, attempt unauthorized network penetration of adjacent virtual tenant subnets, or utilize the infrastructure for crypto mining, spam dispatch, or unlawful network activities.",
        ],
      },
      {
        heading: "3. Payment & Taxation",
        paragraphs: [
          "All service charges are billed in Indian National Rupees (INR) unless otherwise agreed in writing. In accordance with statutory Indian tax laws, 18% Goods and Services Tax (GST) is added to all invoices.",
          "Payment terms are structured on agreed monthly, quarterly, or semi-annual cycles as specified during configuration checkout.",
        ],
      },
      {
        heading: "4. Governing Jurisdiction",
        paragraphs: [
          "These terms and conditions are governed by and construed in accordance with the laws of India. Any disputes arising hereunder shall be subject to the exclusive jurisdiction of the competent courts in Sri Ganganagar, Rajasthan.",
        ],
      },
    ],
  },
  "disclaimer": {
    slug: "disclaimer",
    title: "Service Disclaimer & Licensing Compliance",
    subtitle: "Critical scope boundaries, licensing compliance, and trademark notices.",
    effectiveDate: "January 2026",
    sections: [
      {
        heading: "1. Charges & Service Scope",
        paragraphs: [
          "Charges levied by Saraswati Technologies are strictly for hardware provisioning, compute power, remote connectivity gateways, and 24x7 technical Basis administration support. We do not charge for access to proprietary software licenses.",
          "Our support scope is strictly technical Basis administration. We do not fix functional Implementation Guide (IMG) customization issues, business logic errors, or custom ABAP user scripts.",
        ],
      },
      {
        heading: "2. Training & Educational Materials",
        paragraphs: [
          "Saraswati Technologies does NOT provide SAP software training, instructional training courses, or certification exam tips and tricks. Product configurations described for training, development, or certification sandbox purposes describe client workload environments, not instructional services provided by Saraswati Technologies.",
        ],
      },
      {
        heading: "3. Software Distribution & Copyright",
        paragraphs: [
          "Saraswati Technologies does not sell, copy, distribute, or license SAP copyrighted software or proprietary materials. All systems operate in strict compliance with SAP Non-Commercial Licensing (NCL) guidelines.",
        ],
      },
      {
        heading: "4. Trademark Notice",
        paragraphs: [
          "SAP, SAP S/4HANA, SAP HANA, SAP NetWeaver, SAP Fiori, SAP Business One, SAP ECC, and all other SAP product and service names mentioned herein are trademarks or registered trademarks of SAP SE in Germany and other countries worldwide. Saraswati Technologies is an independent SAP PE Service Partner.",
          "All other product, service, and company names mentioned are trademarks of their respective owners.",
        ],
      },
    ],
  },
  "delivery-policy": {
    slug: "delivery-policy",
    title: "Delivery & Provisioning Policy",
    subtitle: "Electronic fulfillment timelines and handover protocols for SAP environments.",
    effectiveDate: "January 2026",
    sections: [
      {
        heading: "1. Electronic Delivery Protocol",
        paragraphs: [
          "Saraswati Technologies operates a 100% digital fulfillment model for remote SAP server access. No physical shipping is required for remote access and cloud hosting environments.",
          "Upon configuration submission and technical confirmation, remote access coordinates (host IP/FQDN, port, System ID, client number, and initial credentials) are dispatched directly to the primary technical contact via encrypted email.",
        ],
      },
      {
        heading: "2. Provisioning Turnaround SLA",
        paragraphs: [
          "Standard SAP Cloud and On-Premises environments are typically provisioned within 24 to 48 business hours after technical scoping is finalized and initial proforma processing is acknowledged.",
          "Custom multi-tier landscapes requiring extensive HANA memory allocations or specialized network peering may require up to 72 business hours, with full timeline transparency communicated in advance.",
        ],
      },
      {
        heading: "3. Handover Verification & Support",
        paragraphs: [
          "Each delivery includes a complete handover checklist: SAP GUI configuration file, SSL certificate details, and initial login verification. Our Rajasthan NOC desk remains on standby to verify client connectivity immediately upon delivery.",
        ],
      },
    ],
  },
  "refund-policy": {
    slug: "refund-policy",
    title: "Cancellation & Refund Policy",
    subtitle: "Transparent terms regarding contract renewals, technical issues, and cancellations.",
    effectiveDate: "January 2026",
    sections: [
      {
        heading: "1. Technical Commitment & SLA Resolution",
        paragraphs: [
          "Saraswati Technologies is committed to maintaining 99.9% infrastructure uptime. If a client experiences verified connectivity or hardware failures that our engineering team is unable to rectify within standard SLA recovery windows, service credits or pro-rata adjustments will be applied.",
        ],
      },
      {
        heading: "2. Cancellation Notice Period",
        paragraphs: [
          "For monthly and quarterly server tenures, cancellation notices must be communicated at least 7 business days prior to the subsequent billing cycle renewal date via email to support@saraswatitechnologies.in.",
          "Upon contract cancellation, all client data and server snapshots are securely sanitized following standard NIST wipe guidelines post a 7-day retention grace period.",
        ],
      },
      {
        heading: "3. Refund Scope & Deductions",
        paragraphs: [
          "Because server provisioning involves upfront bare-metal rack allocation and compute instance reservations, initial administrative setup fees are non-refundable once the environment has been successfully handed over.",
          "Pro-rata refunds for unused full monthly tenures may be granted at executive discretion upon written review by our operations director.",
        ],
      },
    ],
  },
}
