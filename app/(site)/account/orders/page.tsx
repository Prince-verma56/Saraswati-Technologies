import { redirect } from "next/navigation"

/**
 * Kept as a route because it was linked and bookmarked, but it no longer has a
 * page of its own.
 *
 * It used to render a hardcoded list of invented orders — mock data presented
 * as somebody's real purchase history. The account dashboard now shows the
 * real ones, read from the database for the signed-in customer, so this
 * forwards there rather than keeping a second, fictional answer to the same
 * question.
 */
export default function AccountOrdersPage() {
  redirect("/account")
}
