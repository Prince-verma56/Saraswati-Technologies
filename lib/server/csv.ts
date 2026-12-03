import "server-only"

/**
 * RFC 4180 CSV with spreadsheet formula-injection protection (OWASP): any cell
 * starting with =, +, -, @, tab or carriage return is prefixed with a single
 * quote so spreadsheet software treats it as text. Every cell is quoted and
 * embedded quotes are doubled. A UTF-8 BOM keeps non-ASCII names intact in Excel.
 */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/

export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value)
  if (FORMULA_TRIGGER.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","))
  return `﻿${lines.join("\r\n")}\r\n`
}
