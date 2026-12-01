import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { AccountNav } from "@/components/account/account-nav"
import { AccountFavorites } from "@/components/account/account-favorites"

export const metadata: Metadata = {
  title: "Saved SAP Systems | Customer Account Portal",
  description: "View and manage your bookmarked SAP cloud and on-premises server environments.",
}

export default function AccountFavoritesPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <div className="max-w-5xl mx-auto space-y-8">
          <AccountNav />
          <AccountFavorites />
        </div>
      </Container>
    </div>
  )
}
