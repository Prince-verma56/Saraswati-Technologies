/**
 * Standard data formatters for currency, dates, numbers, and strings.
 */

export function formatPriceINR(amount?: number): string {
  if (amount === undefined || amount === null) {
    return "Pricing upon request"
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString)
    return new Intl.DateTimeFormat("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date)
  } catch {
    return dateString
  }
}

export function formatPhoneNumber(phone: string): string {
  return phone.replace(/(\+91)(\d{5})(\d{5})/, "$1 $2 $3")
}
