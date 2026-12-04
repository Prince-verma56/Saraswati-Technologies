import type { CurrencyConfig, Money } from "./types"

/**
 * Exact money arithmetic.
 *
 * Every amount is integer minor units in a bigint. Nothing here produces a
 * float, so no sequence of operations can accumulate the rounding error that
 * ordinary JavaScript numbers introduce once amounts get large — and the
 * catalogue already contains ₹7,67,000.
 */

/** 10^n as a bigint. */
export function pow10(n: number): bigint {
  return 10n ** BigInt(Math.max(0, Math.trunc(n)))
}

/**
 * Divides and rounds half away from zero — the ordinary commercial rule, and
 * the one a reader expects when ₹5,900 becomes $63.45.
 */
export function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new RangeError("Division by zero in money arithmetic")
  const negative = numerator < 0n !== denominator < 0n
  const a = numerator < 0n ? -numerator : numerator
  const b = denominator < 0n ? -denominator : denominator
  const quotient = a / b
  const remainder = a % b
  // Round up when the remainder is at least half the divisor.
  const rounded = remainder * 2n >= b ? quotient + 1n : quotient
  return negative ? -rounded : rounded
}

/**
 * Parses a fixed-point decimal string into an integer scaled by 10^scale.
 * Takes the stored string rather than a parsed number, so the rate never
 * passes through a float on its way out of the database.
 */
export function parseDecimalToScaled(value: string, scale: number): bigint {
  const trimmed = value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) throw new RangeError(`Not a decimal number: ${value}`)
  const negative = trimmed.startsWith("-")
  const [whole, fraction = ""] = (negative ? trimmed.slice(1) : trimmed).split(".")
  // Pad or round the fraction to exactly `scale` digits.
  const padded = fraction.padEnd(scale, "0")
  const kept = padded.slice(0, scale)
  const dropped = padded.slice(scale)
  let scaled = BigInt(whole + (kept === "" ? "" : kept))
  if (dropped !== "" && Number(dropped[0]) >= 5) scaled += 1n
  return negative ? -scaled : scaled
}

/** Builds money from a major-unit amount, e.g. 5900 rupees to 590000 paise. */
export function fromMajor(major: number, config: CurrencyConfig): Money {
  if (!Number.isFinite(major)) throw new RangeError(`Not a finite amount: ${major}`)
  // Routed through a fixed-point string so 0.1-style binary error cannot enter.
  return { minor: parseDecimalToScaled(major.toFixed(config.minorUnitDigits), config.minorUnitDigits), code: config.code }
}

/** Major units as a number, for formatting only — never for further arithmetic. */
export function toMajorNumber(money: Money, config: CurrencyConfig): number {
  return Number(money.minor) / Number(pow10(config.minorUnitDigits))
}

export function multiplyMoney(money: Money, factor: number): Money {
  if (!Number.isInteger(factor)) throw new RangeError("Quantities must be whole numbers")
  return { minor: money.minor * BigInt(factor), code: money.code }
}

export function addMoney(a: Money, b: Money): Money {
  if (a.code !== b.code) throw new RangeError(`Cannot add ${a.code} to ${b.code}`)
  return { minor: a.minor + b.minor, code: a.code }
}

export const zeroMoney = (code: string): Money => ({ minor: 0n, code })
