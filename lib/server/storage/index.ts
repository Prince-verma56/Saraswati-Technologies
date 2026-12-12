import "server-only"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { AwsClient } from "aws4fetch"
import { getEnv } from "../env"

/**
 * Storage abstraction for uploaded media. Binary files never go into database
 * columns: the database holds metadata and an object key, the adapter holds
 * the bytes. Public delivery always goes through /media/... so the URL scheme
 * is identical for every adapter.
 */
export interface MediaStorage {
  readonly provider: "local" | "s3"
  put(key: string, body: Buffer, contentType: string): Promise<void>
  get(key: string): Promise<Buffer | null>
  delete(key: string): Promise<void>
}

/**
 * The only shapes of key this storage will touch.
 *
 * `uploads/` holds media-library images; `documents/` holds installation PDFs,
 * which are small enough to live here and be served with an access check
 * applied. Software packages are deliberately absent: they stay with the host
 * built to serve them, and nothing in this application streams one.
 */
const SAFE_KEY = /^(uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(png|jpg|webp|svg)|documents\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf)$/

function assertSafeKey(key: string) {
  if (!SAFE_KEY.test(key)) throw new Error("Rejected storage key")
}

/** Filesystem adapter: development and self-hosting with a persistent disk. */
class LocalStorage implements MediaStorage {
  readonly provider = "local" as const
  private readonly root = path.resolve(getEnv().MEDIA_LOCAL_DIR)

  private resolve(key: string) {
    assertSafeKey(key)
    const full = path.resolve(this.root, key)
    if (!full.startsWith(this.root + path.sep)) throw new Error("Rejected storage path")
    return full
  }

  async put(key: string, body: Buffer) {
    const full = this.resolve(key)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, body, { flag: "wx" })
  }

  async get(key: string) {
    try {
      return await readFile(this.resolve(key))
    } catch {
      return null
    }
  }

  async delete(key: string) {
    await rm(this.resolve(key), { force: true })
  }
}

/** Any S3-compatible object store (AWS S3, Cloudflare R2, MinIO, …), signed with SigV4. */
class S3Storage implements MediaStorage {
  readonly provider = "s3" as const
  private readonly client: AwsClient
  private readonly baseUrl: string

  constructor() {
    const env = getEnv()
    if (!env.S3_ENDPOINT || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
      throw new Error("MEDIA_STORAGE=s3 requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.")
    }
    this.client = new AwsClient({
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      region: env.S3_REGION,
      service: "s3",
    })
    this.baseUrl = `${env.S3_ENDPOINT.replace(/\/+$/, "")}/${env.S3_BUCKET}`
  }

  private url(key: string) {
    assertSafeKey(key)
    return `${this.baseUrl}/${key}`
  }

  async put(key: string, body: Buffer, contentType: string) {
    const response = await this.client.fetch(this.url(key), {
      method: "PUT",
      body: new Uint8Array(body),
      headers: { "Content-Type": contentType, "Content-Length": String(body.length) },
    })
    if (!response.ok) throw new Error(`Object storage upload failed (${response.status})`)
  }

  async get(key: string) {
    const response = await this.client.fetch(this.url(key), { method: "GET" })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Object storage read failed (${response.status})`)
    return Buffer.from(await response.arrayBuffer())
  }

  async delete(key: string) {
    const response = await this.client.fetch(this.url(key), { method: "DELETE" })
    if (!response.ok && response.status !== 404) throw new Error(`Object storage delete failed (${response.status})`)
  }
}

let instance: MediaStorage | null = null

export function getStorage(): MediaStorage {
  instance ??= getEnv().MEDIA_STORAGE === "s3" ? new S3Storage() : new LocalStorage()
  return instance
}
