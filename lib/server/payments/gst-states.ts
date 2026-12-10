import "server-only"

/**
 * ISO 3166-2 subdivision code → GST state code.
 *
 * These are two different numbering systems for the same places, and the
 * billing form speaks one while a GSTIN speaks the other. Comparing them
 * directly — "RJ" against "08" — silently makes every intra-state sale look
 * inter-state, which charges IGST where CGST and SGST are due. The tax
 * collected is the same amount; the heads it is reported under are wrong, and
 * that is a filing problem rather than a display one.
 *
 * The codes are the statutory list published with the GST state code schedule.
 */
const GST_STATE_BY_ISO: Record<string, string> = {
  JK: "01", // Jammu and Kashmir
  HP: "02", // Himachal Pradesh
  PB: "03", // Punjab
  CH: "04", // Chandigarh
  UT: "05", // Uttarakhand
  HR: "06", // Haryana
  DL: "07", // Delhi
  RJ: "08", // Rajasthan
  UP: "09", // Uttar Pradesh
  BR: "10", // Bihar
  SK: "11", // Sikkim
  AR: "12", // Arunachal Pradesh
  NL: "13", // Nagaland
  MN: "14", // Manipur
  MZ: "15", // Mizoram
  TR: "16", // Tripura
  ML: "17", // Meghalaya
  AS: "18", // Assam
  WB: "19", // West Bengal
  JH: "20", // Jharkhand
  OR: "21", // Odisha
  OD: "21", // Odisha, under its other ISO spelling
  CT: "22", // Chhattisgarh
  CG: "22",
  MP: "23", // Madhya Pradesh
  GJ: "24", // Gujarat
  DH: "26", // Dadra and Nagar Haveli and Daman and Diu (merged)
  DN: "26",
  DD: "26",
  MH: "27", // Maharashtra
  KA: "29", // Karnataka
  GA: "30", // Goa
  LD: "31", // Lakshadweep
  KL: "32", // Kerala
  TN: "33", // Tamil Nadu
  PY: "34", // Puducherry
  AN: "35", // Andaman and Nicobar Islands
  TG: "36", // Telangana
  TS: "36",
  AP: "37", // Andhra Pradesh
  LA: "38", // Ladakh
}

/**
 * The GST state code for an Indian subdivision, or "" when it is not one.
 *
 * An empty result is treated as "not the seller's state", which charges IGST.
 * That is the safer direction to be wrong in: inter-state is the default
 * treatment for anything we cannot positively identify as local.
 */
export function gstStateCode(isoSubdivision: string): string {
  return GST_STATE_BY_ISO[isoSubdivision.trim().toUpperCase()] ?? ""
}
