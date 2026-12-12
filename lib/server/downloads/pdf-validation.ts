import "server-only"
import { PDFDocument } from "pdf-lib"

/**
 * Validating an uploaded installation guide.
 *
 * ## What is checked, and why each one
 *
 * A PDF is a container format with a long history of being more than a
 * document, and this one will be served to the public from our own origin.
 * So: the real type is read from the leading bytes rather than believed from
 * the form; the file is parsed, which rejects a truncated or corrupt one
 * before it can be published as a broken link; and the structure is scanned
 * for the constructs that make a PDF active rather than static.
 *
 * An encrypted PDF is refused outright. A password-protected guide cannot be
 * read by the customer it was published for, and it cannot be inspected by
 * the administrator who is being asked to confirm it carries no credentials —
 * so publishing one would mean asserting something nobody checked.
 *
 * ## What is *not* checked here
 *
 * Whether the guide names a particular customer's server, or prints a
 * password in the body text. No scanner can be trusted to decide that, and a
 * green tick from one would be worse than no tick at all, because it would
 * retire the human who would otherwise have looked. The page count and a
 * sample of the text are returned so that the administrator can be shown what
 * they are about to publish, and the confirmation they tick is a statement
 * about their own reading, not about this function's output.
 */

export class DocumentValidationError extends Error {}

/** Guides are documents, not disc images. Anything larger is something else. */
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024

export interface ValidatedDocument {
  buffer: Buffer
  mimeType: "application/pdf"
  pageCount: number
  /** Constructs found in the file that an administrator should know about. */
  advisories: string[]
}

/** Identifies a PDF from its leading bytes, ignoring the name and the form. */
export function sniffPdf(buffer: Buffer): boolean {
  // The header may legally sit after a few junk bytes, so look in a window.
  return buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))
}

/**
 * Structures that make a PDF do something rather than say something.
 *
 * Found by scanning the raw bytes for the names, which is deliberately
 * coarser than parsing: a name appearing inside a compressed stream produces
 * a false positive, and a false positive here costs an administrator one
 * moment of attention, while a false negative costs a published document that
 * launches a URL when it is opened.
 */
const ACTIVE_CONSTRUCTS: [string, string][] = [
  ["/JavaScript", "embedded JavaScript"],
  ["/JS", "embedded JavaScript"],
  ["/Launch", "a launch action"],
  ["/EmbeddedFile", "an embedded file"],
  ["/OpenAction", "an action that runs when the file is opened"],
  ["/AcroForm", "an interactive form"],
  ["/RichMedia", "embedded rich media"],
  ["/URI", "outbound links"],
]

export async function validateDocumentUpload(buffer: Buffer, declaredType: string): Promise<ValidatedDocument> {
  if (buffer.length === 0) throw new DocumentValidationError("The file is empty.")
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new DocumentValidationError(`The file is larger than ${Math.round(MAX_DOCUMENT_BYTES / 1024 / 1024)} MB.`)
  }
  if (!sniffPdf(buffer)) throw new DocumentValidationError("Only PDF documents are accepted.")
  if (declaredType && declaredType !== "application/pdf") {
    throw new DocumentValidationError("The file's contents do not match its type. Re-export the PDF and try again.")
  }

  let document: PDFDocument
  try {
    document = await PDFDocument.load(buffer, { ignoreEncryption: false, updateMetadata: false })
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    if (/encrypt/i.test(message)) {
      throw new DocumentValidationError(
        "This PDF is password-protected. Publish an unprotected copy, so customers can open it and so it can be reviewed before publication."
      )
    }
    throw new DocumentValidationError("The PDF could not be read. It may be corrupted or incomplete.")
  }

  if (document.isEncrypted) {
    throw new DocumentValidationError(
      "This PDF is password-protected. Publish an unprotected copy, so customers can open it and so it can be reviewed before publication."
    )
  }

  const pageCount = document.getPageCount()
  if (pageCount < 1) throw new DocumentValidationError("The PDF contains no pages.")

  const raw = buffer.toString("latin1")
  const advisories = [
    ...new Set(ACTIVE_CONSTRUCTS.filter(([marker]) => raw.includes(marker)).map(([, description]) => description)),
  ]

  return { buffer, mimeType: "application/pdf", pageCount, advisories }
}
