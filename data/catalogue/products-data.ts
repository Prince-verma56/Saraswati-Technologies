export type ProductDeployment = "Cloud" | "On-Premises" | "Hybrid"

export type ProductCategory =
  | "ERP Solutions"
  | "Database & Platform"
  | "Analytics & BI"
  | "Industry Solutions"
  | "Add-Ons & Tools"

export interface CatalogueProduct {
  id: string
  slug: string
  title: string
  shortDescription: string
  deployment: ProductDeployment
  category: ProductCategory
  image?: string | null
  visualUrl?: string | null
  featured: boolean
  sourceAppearance: string
}

export const ALL_CATALOGUE_PRODUCTS: CatalogueProduct[] = [
  {
    "id": "prod-44",
    "slug": "sap-s-4hana-2025-with-fiori-faa",
    "title": "SAP S/4HANA",
    "shortDescription": "Next-generation ERP for digital transformation and enterprise scale.",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-27",
    "slug": "sap-business-one-2608",
    "title": "SAP Business One",
    "shortDescription": "Integrated ERP designed for small and mid-sized enterprises.",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-31",
    "slug": "sap-ecc-6-0-ehp8-ides",
    "title": "SAP ECC",
    "shortDescription": "A robust and customizable enterprise core ERP platform.",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-37",
    "slug": "sap-hana-xsa-2-7",
    "title": "SAP HANA",
    "shortDescription": "In-memory database platform for real-time data processing.",
    "deployment": "Cloud",
    "category": "Database & Platform",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-22",
    "slug": "sap-bi-bw-7-5-on-hana",
    "title": "SAP BW/BI",
    "shortDescription": "Business intelligence and enterprise data warehousing engine.",
    "deployment": "Cloud",
    "category": "Analytics & BI",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-45",
    "slug": "sap-s-4hana-mdg",
    "title": "SAP MDG",
    "shortDescription": "Master data governance for data quality, consistency, and compliance.",
    "deployment": "Cloud",
    "category": "Database & Platform",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-42",
    "slug": "sap-pi-po7-5-with-ecc",
    "title": "SAP PI/PO",
    "shortDescription": "Process integration and enterprise connectivity middleware.",
    "deployment": "On-Premises",
    "category": "Add-Ons & Tools",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-02",
    "slug": "sap-btp-starter-package",
    "title": "SAP BTP",
    "shortDescription": "Build, extend and integrate business applications in the cloud.",
    "deployment": "Cloud",
    "category": "Database & Platform",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-01",
    "slug": "sap-ariba-training-certification-server",
    "title": "SAP Ariba Training & Certification Server",
    "shortDescription": "SAP Ariba SAP Ariba Training & Certification Server",
    "deployment": "Cloud",
    "category": "Add-Ons & Tools",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-03",
    "slug": "sap-business-data-cloud-bdc",
    "title": "SAP Business Data Cloud (BDC)",
    "shortDescription": "SAP Datasphere With S/4HANA",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-04",
    "slug": "sap-cpi-certification-server",
    "title": "SAP CPI Certification Server",
    "shortDescription": "SAP CPI Certification System",
    "deployment": "Cloud",
    "category": "Add-Ons & Tools",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-05",
    "slug": "sap-cpq",
    "title": "SAP CPQ",
    "shortDescription": "SAP CPQ Certification System",
    "deployment": "Cloud",
    "category": "Add-Ons & Tools",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-06",
    "slug": "sap-dmc",
    "title": "SAP DMC",
    "shortDescription": "SAP DMC Cloud Server For 3 Months",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-07",
    "slug": "sap-fieldglass",
    "title": "SAP Fieldglass",
    "shortDescription": "SAP Fieldglass Certification System",
    "deployment": "Cloud",
    "category": "Add-Ons & Tools",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-08",
    "slug": "sap-iag-consulting-server",
    "title": "SAP IAG Consulting Server",
    "shortDescription": "SAP IAG Cloud Server Access For 3 Months",
    "deployment": "Cloud",
    "category": "Add-Ons & Tools",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-09",
    "slug": "sap-ibp-with-cpi-ds-s-4hana",
    "title": "SAP IBP With CPI-DS & S/4HANA",
    "shortDescription": "SAP IBP with Excel-Addin, CPI-DS & S/4HANA",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-10",
    "slug": "sap-joule-with-ai",
    "title": "SAP Joule With AI",
    "shortDescription": "SAP Joule for Developers, ABAP AI Capabilities",
    "deployment": "Cloud",
    "category": "Analytics & BI",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-11",
    "slug": "sap-learning-hub-partner-edition",
    "title": "SAP Learning Hub - Partner Edition",
    "shortDescription": "SAP Learning Hub Access - Partner Edition",
    "deployment": "Hybrid",
    "category": "Add-Ons & Tools",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-12",
    "slug": "sap-s-4hana-cloud-public-edition-with-cbc",
    "title": "SAP S/4HANA Cloud Public Edition With CBC",
    "shortDescription": "SAP S/4HANA Cloud Public Edition Training Server",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-13",
    "slug": "sap-sac-bi-planning-with-s-4hana-2025",
    "title": "SAP SAC (BI & Planning) With S/4HANA 2025",
    "shortDescription": "SAP SAC Full Version with S/4HANA Live Data Connection",
    "deployment": "Cloud",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-14",
    "slug": "sap-sale-service-cloud-v2",
    "title": "SAP Sale & Service Cloud V2",
    "shortDescription": "SAP Sale & Service Cloud V2 Training System",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-15",
    "slug": "sap-signavio-consulting-system-starter-package",
    "title": "SAP Signavio Consulting System Starter Package",
    "shortDescription": "SAP Signavio For 3 Month Access",
    "deployment": "Cloud",
    "category": "Analytics & BI",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-16",
    "slug": "sap-success-factor-business-package",
    "title": "SAP Success Factor Business Package",
    "shortDescription": "SAP Success Factor Direct URL Base Access",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-17",
    "slug": "sap-success-factor-ecp",
    "title": "SAP Success Factor ECP",
    "shortDescription": "SAP Success Factor ECP For 1 Month",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": true,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-18",
    "slug": "sap-success-factor-smart-recruiters",
    "title": "SAP Success Factor Smart Recruiters",
    "shortDescription": "SmartRecruiters",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": false,
    "sourceAppearance": "cloud-category",
    "image": null
  },
  {
    "id": "prod-19",
    "slug": "dedicated-sap-s-4hana-cloud-private-edition-2025-fsp0-with-ssl",
    "title": "Dedicated SAP S/4HANA Cloud Private Edition 2025 FSP0 With SSL",
    "shortDescription": "Dedicated SAP S/4HANA Cloud Private Edition",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-20",
    "slug": "sap-abap-on-hana-2025",
    "title": "SAP ABAP On HANA 2025",
    "shortDescription": "SAP ABAP On HANA With SSL",
    "deployment": "On-Premises",
    "category": "Database & Platform",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-21",
    "slug": "sap-attp-2310",
    "title": "SAP ATTP 2310",
    "shortDescription": "SAP ATTP 2310 With Backend S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-23",
    "slug": "sap-bobj-2025-with-bods-2025",
    "title": "SAP BOBJ 2025 With BODS 2025",
    "shortDescription": "SAP BO/DS 2025 + Reporting Tools",
    "deployment": "On-Premises",
    "category": "Analytics & BI",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-24",
    "slug": "sap-bpc-2021",
    "title": "SAP BPC 2021",
    "shortDescription": "SAP BPC 11.1 With S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-25",
    "slug": "sap-brim-2025",
    "title": "SAP BRIM 2025",
    "shortDescription": "SAP BRIM (CC + CI + SOM) With S/4HANA 2022",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-26",
    "slug": "sap-bw-4hana-2023-sps7",
    "title": "SAP BW/4HANA 2023 SPS7",
    "shortDescription": "SAP Bw/4HANA + S/4HANA Server Access",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-28",
    "slug": "sap-business-suit-with-ecc",
    "title": "SAP Business Suit With ECC",
    "shortDescription": "SAP CRM 7.4 + CRM Web UI",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-29",
    "slug": "sap-car-6-0",
    "title": "SAP CAR 6.0",
    "shortDescription": "SAP CAR 6.0 + S/4HANA + ISR",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-30",
    "slug": "sap-drc-cloud-edition",
    "title": "SAP DRC Cloud Edition",
    "shortDescription": "SAP DRC With S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-32",
    "slug": "sap-ectr-1-1-with-s-4hana-2023",
    "title": "SAP ECTR 1.1 With S/4HANA 2023",
    "shortDescription": "SAP ECTR + S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-33",
    "slug": "sap-ehsm-with-s-4hana",
    "title": "SAP EHSM With S/4HANA",
    "shortDescription": "SAP EHSM With NWBC",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category-only; absent from /products crawl",
    "image": null
  },
  {
    "id": "prod-34",
    "slug": "sap-ewm-tm-with-s-4hana-embedded",
    "title": "SAP EWM & TM With S/4HANA Embedded",
    "shortDescription": "SAP EWM & TM Embedded With S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-35",
    "slug": "sap-grc-12-0-with-s-4hana-2023",
    "title": "SAP GRC 12.0 With S/4HANA 2023",
    "shortDescription": "SAP GRC 12.0 + S4HANA + NWBC + FIORI",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-36",
    "slug": "sap-gts-ed-for-s-4hana-2310",
    "title": "SAP GTS ED For S/4HANA 2310",
    "shortDescription": "SAP GTS 2310 S/4HANA System",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-38",
    "slug": "sap-is-insurance-re-insurance-pscd-with-s-4hana-2023",
    "title": "SAP IS-Insurance, Re-insurance. PSCD With S/4HANA 2023",
    "shortDescription": "SAP Insurance + S4HANA + Reinsurance",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-39",
    "slug": "sap-is-retail-fashion-with-s-4hana-2025",
    "title": "SAP IS-Retail, Fashion with S/4HANA 2025",
    "shortDescription": "SAP S/4HANA With Fashion & Retail",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": true,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-40",
    "slug": "sap-mii-15-5-with-s-4hana",
    "title": "SAP MII 15.5 With & S/4HANA",
    "shortDescription": "SAP MII 15.5 With PcO & S/4HANA",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-41",
    "slug": "sap-papm-3-0",
    "title": "SAP PAPM 3.0",
    "shortDescription": "SAP PAPM 3.0 With S/4HANA 2023",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-43",
    "slug": "sap-s-4hana-administration-server",
    "title": "SAP S/4HANA Administration Server",
    "shortDescription": "SAP S/4HANA Basis Server",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-46",
    "slug": "sap-s4-isu-with-ctrm-s4scd-2023",
    "title": "SAP S4/ISU With CTRM & S4SCD 2023",
    "shortDescription": "SAP ISU With CTRM Over S/4HANA 2023",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-47",
    "slug": "sap-scm-7-4",
    "title": "SAP SCM 7.4",
    "shortDescription": "SAP SCM 7.5 With ECC",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-48",
    "slug": "sap-srm-7-4",
    "title": "SAP SRM 7.4",
    "shortDescription": "SAP SRM 7.4 + NWBC + ECC",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-49",
    "slug": "sap-solution-manager-7-2-sps17-with-hana-db",
    "title": "SAP Solution Manager 7.2 SPS17 With HANA DB",
    "shortDescription": "SAP Solman 7.2 With HANA DB",
    "deployment": "On-Premises",
    "category": "Database & Platform",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-50",
    "slug": "sap-trm-2023-with-s-4hana-2023",
    "title": "SAP TRM 2023 With S/4HANA 2023",
    "shortDescription": "SAP TRM + S4HANA 2023",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-51",
    "slug": "sap-transport-management-with-s-4hana-2025",
    "title": "SAP Transport Management With S/4HANA 2025",
    "shortDescription": "SAP TM Remote Server Access",
    "deployment": "On-Premises",
    "category": "ERP Solutions",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-52",
    "slug": "sap-vim-23-4",
    "title": "SAP VIM 23.4",
    "shortDescription": "SAP VIM 23.4 With S4HANA & IES",
    "deployment": "On-Premises",
    "category": "Add-Ons & Tools",
    "featured": false,
    "sourceAppearance": "on-premises-category",
    "image": null
  },
  {
    "id": "prod-53",
    "slug": "sap-field-service-and-asset-management",
    "title": "SAP Field Service and Asset Management",
    "shortDescription": "SAP Field Service Management Server For 3 Months",
    "deployment": "Cloud",
    "category": "Industry Solutions",
    "featured": false,
    "sourceAppearance": "main-products-index-only; absent from cloud-category crawl",
    "image": null
  }
];
