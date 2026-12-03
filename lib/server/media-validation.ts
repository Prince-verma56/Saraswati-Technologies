import "server-only"
import sharp, { type Metadata } from "sharp"

export type AllowedMime = "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml"

export const ALLOWED_MIME: Record<AllowedMime, { extension: "png" | "jpg" | "webp" | "svg" }> = {
  "image/png": { extension: "png" },
  "image/jpeg": { extension: "jpg" },
  "image/webp": { extension: "webp" },
  "image/svg+xml": { extension: "svg" },
}

export const MAX_DIMENSION = 8000
export const MIN_DIMENSION = 16

export class MediaValidationError extends Error {}

/** Identifies the real file type from its leading bytes, ignoring name and declared type. */
export function sniffMime(buffer: Buffer): AllowedMime | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png"
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg"
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp"
  const head = buffer.subarray(0, 1024).toString("utf8").replace(/^﻿/, "").trimStart()
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head)) return "image/svg+xml"
  return null
}

/**
 * Strict SVG validation. Rather than trying to rewrite unsafe markup, any SVG
 * containing scripting, event handlers, external references, embedded HTML or
 * entity declarations is rejected outright. Delivered SVGs additionally carry a
 * sandboxing Content-Security-Policy (see app/media route).
 */
export function assertSafeSvg(buffer: Buffer): { width: number | null; height: number | null } {
  const text = buffer.toString("utf8")
  if (text.includes("\u0000")) throw new MediaValidationError("The SVG contains binary data.")
  const rules: [RegExp, string][] = [
    [/<!DOCTYPE|<!ENTITY/i, "document type or entity declarations"],
    [/<script[\s>]/i, "scripts"],
    [/\son[a-z]+\s*=/i, "event handler attributes"],
    [/<foreignObject[\s>]/i, "embedded HTML"],
    [/(javascript|vbscript|data:text\/html)\s*:/i, "script URLs"],
    [/\b(xlink:)?href\s*=\s*["']\s*(?!#)/i, "external references"],
    [/<(iframe|embed|object|audio|video|use\s+[^>]*href\s*=\s*["']\s*https?:)/i, "embedded content"],
    [/@import|url\(\s*["']?\s*(https?:|\/\/)/i, "external stylesheet references"],
    [/<\?xml-stylesheet/i, "external stylesheets"],
  ]
  for (const [pattern, reason] of rules) {
    if (pattern.test(text)) throw new MediaValidationError(`SVG files may not contain ${reason}.`)
  }
  const svgTag = text.match(/<svg\b[^>]*>/i)?.[0] ?? ""
  const numberAttr = (name: string) => {
    const match = svgTag.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, "i"))
    return match ? Math.round(Number(match[1])) : null
  }
  let width = numberAttr("width")
  let height = numberAttr("height")
  if (width === null || height === null) {
    const viewBox = svgTag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i)
    if (viewBox) {
      width = Math.round(Number(viewBox[1]))
      height = Math.round(Number(viewBox[2]))
    }
  }
  return { width, height }
}

export interface ProcessedImage {
  buffer: Buffer
  mime: AllowedMime
  extension: "png" | "jpg" | "webp" | "svg"
  width: number | null
  height: number | null
}

/**
 * Validates an upload end-to-end: size, declared vs. actual type (file
 * signature), decodability and dimensions. Raster images are re-encoded, which
 * applies EXIF orientation and strips metadata such as GPS coordinates and any
 * bytes appended after the image data.
 */
export async function processUpload(buffer: Buffer, declaredType: string, maxBytes: number): Promise<ProcessedImage> {
  if (buffer.length === 0) throw new MediaValidationError("The file is empty.")
  if (buffer.length > maxBytes) throw new MediaValidationError(`The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.`)

  const detected = sniffMime(buffer)
  if (!detected) throw new MediaValidationError("Only PNG, JPEG, WebP and SVG images are accepted.")
  const declared = declaredType === "image/jpg" ? "image/jpeg" : declaredType
  if (declared && declared !== detected) {
    throw new MediaValidationError("The file's contents do not match its type. Re-export the image and try again.")
  }

  if (detected === "image/svg+xml") {
    const { width, height } = assertSafeSvg(buffer)
    return { buffer, mime: detected, extension: "svg", width, height }
  }

  let metadata: Metadata
  try {
    metadata = await sharp(buffer, { failOn: "error", limitInputPixels: MAX_DIMENSION * MAX_DIMENSION }).metadata()
  } catch {
    throw new MediaValidationError("The image could not be decoded. It may be corrupted.")
  }
  const expectedFormat = { "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp" }[detected]
  if (metadata.format !== expectedFormat) throw new MediaValidationError("The image format could not be verified.")
  if ((metadata.pages ?? 1) > 1) throw new MediaValidationError("Animated images are not supported.")

  const pipeline = sharp(buffer, { failOn: "error", limitInputPixels: MAX_DIMENSION * MAX_DIMENSION }).rotate()
  const encoded =
    detected === "image/png"
      ? pipeline.png({ compressionLevel: 9 })
      : detected === "image/jpeg"
        ? pipeline.jpeg({ quality: 88, mozjpeg: true })
        : pipeline.webp({ quality: 88 })
  const { data, info } = await encoded.toBuffer({ resolveWithObject: true })

  if (info.width < MIN_DIMENSION || info.height < MIN_DIMENSION) {
    throw new MediaValidationError(`Images must be at least ${MIN_DIMENSION}×${MIN_DIMENSION} pixels.`)
  }
  if (info.width > MAX_DIMENSION || info.height > MAX_DIMENSION) {
    throw new MediaValidationError(`Images may be at most ${MAX_DIMENSION} pixels on either side.`)
  }
  if (data.length > maxBytes) throw new MediaValidationError("The processed image exceeds the size limit.")

  return { buffer: data, mime: detected, extension: ALLOWED_MIME[detected].extension, width: info.width, height: info.height }
}
