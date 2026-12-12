import { connection } from "next/server"
import { currentCustomer } from "@/lib/server/auth/customer-session"
import { getCurrentAdmin } from "@/lib/server/auth/guards"
import { hasDatabase } from "@/lib/server/env"

/**
 * Whether this visitor may open the restricted resources on the page.
 *
 * ## Why a request rather than reading the cookie in the page
 *
 * The download centre is prerendered and shared by every visitor. Reading a
 * session cookie in it would make the whole route dynamic and would put one
 * person's state into a cache that serves everybody. So the page renders the
 * public view, and a page that happens to contain a restricted resource asks
 * this one question — once — to decide whether to show "Open" or "Sign in".
 *
 * ## Why the answer is three booleans and nothing else
 *
 * It is a labelling decision, not an authorisation: every restricted address
 * is still checked on the server when it is asked for. So this returns the
 * least it can — no name, no e-mail, no account id — because an endpoint that
 * returned a profile would become one that leaked a profile.
 */

export async function GET() {
  await connection()
  const headers = { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" }

  if (!hasDatabase()) return Response.json({ signedIn: false, verified: false, entitled: false }, { headers })

  const admin = await getCurrentAdmin()
  if (admin) return Response.json({ signedIn: true, verified: true, entitled: true }, { headers })

  const identity = await currentCustomer()
  if (!identity) return Response.json({ signedIn: false, verified: false, entitled: false }, { headers })

  return Response.json(
    { signedIn: true, verified: identity.customer.emailVerified, entitled: identity.customer.emailVerified },
    { headers }
  )
}
