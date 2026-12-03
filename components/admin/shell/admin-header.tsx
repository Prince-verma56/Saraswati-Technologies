"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { Bell, ChevronDown, KeyRound, Loader2, LogOut, Menu, Search } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { adminSearchAction, type SearchResult } from "@/app/admin/_actions/search"
import { logoutAction } from "@/app/admin/_actions/auth"
import { sectionForPath } from "@/lib/admin/navigation"
import { cn } from "@/lib/utils"
import { SidebarBrand, SidebarFooter, SidebarNav, type SidebarProps } from "./admin-sidebar"

export interface HeaderNotification {
  id: string
  title: string
  detail: string
  href: string
}

interface HeaderProps extends SidebarProps {
  user: { name: string; email: string; roleName: string }
  notifications: HeaderNotification[]
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

export function AdminHeader({ user, notifications, allowed, badges }: HeaderProps) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const section = sectionForPath(pathname)

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[#e6ebf3] bg-white/85 px-4 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className="flex size-9 items-center justify-center rounded-lg text-ink transition-colors hover:bg-[#f1f4f9] lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" showCloseButton className="w-[18rem] gap-0 p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <SidebarBrand />
          <SidebarNav allowed={allowed} badges={badges} onNavigate={() => setMenuOpen(false)} />
          <SidebarFooter />
        </SheetContent>
      </Sheet>

      <p className="min-w-0 truncate text-sm font-semibold text-ink">
        <span className="hidden text-muted-foreground sm:inline">Admin Control Center</span>
        {section && (
          <>
            <span className="mx-2 hidden text-[#c3ccdb] sm:inline" aria-hidden="true">/</span>
            {section.label}
          </>
        )}
      </p>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-9 items-center gap-2 rounded-lg border border-[#e3e8f2] bg-[#f8fafd] px-2.5 text-[13px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-ink sm:w-60 sm:px-3"
          aria-label="Search the admin (Ctrl+K)"
        >
          <Search className="size-4" />
          <span className="hidden sm:inline">Search…</span>
          <kbd className="ml-auto hidden rounded border border-[#dfe5ef] bg-white px-1.5 font-mono text-[10.5px] text-muted-foreground sm:inline">Ctrl K</kbd>
        </button>
        <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
        <Notifications items={notifications} />
        <ProfileMenu user={user} />
      </div>
    </header>
  )
}

function Notifications({ items }: { items: HeaderNotification[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative flex size-9 items-center justify-center rounded-lg text-[#4b5673] outline-none transition-colors hover:bg-[#f1f4f9] focus-visible:ring-3 focus-visible:ring-primary/20"
        aria-label={items.length ? `Notifications (${items.length})` : "Notifications"}
      >
        <Bell className="size-[18px]" />
        {items.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-[#e5484d] ring-2 ring-white" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="border-b border-[#edf1f7] px-4 py-3 text-[13px] font-semibold text-ink">Notifications</div>
        {items.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">You&apos;re all caught up.</p>
        ) : (
          <DropdownMenuGroup className="max-h-80 overflow-y-auto p-1">
            {items.map((item) => (
              <DropdownMenuItem key={item.id} render={<Link href={item.href} />} className="flex flex-col items-start gap-0.5 rounded-md px-3 py-2.5">
                <span className="text-[13px] font-semibold text-ink">{item.title}</span>
                <span className="text-xs text-muted-foreground">{item.detail}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ProfileMenu({ user }: { user: HeaderProps["user"] }) {
  const [pending, startTransition] = React.useTransition()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-9 items-center gap-2 rounded-lg pl-1 pr-1.5 outline-none transition-colors hover:bg-[#f1f4f9] focus-visible:ring-3 focus-visible:ring-primary/20 sm:pr-2">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-brand-violet text-[11px] font-bold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-36 truncate text-[13px] font-semibold text-ink">{user.name}</span>
          <span className="block text-[11px] text-muted-foreground">{user.roleName}</span>
        </span>
        <ChevronDown aria-hidden="true" className="hidden size-3.5 text-muted-foreground md:block" />
        <span className="sr-only">Account menu for {user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1.5">
            <span className="block truncate text-[13px] font-semibold text-ink">{user.name}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/admin/profile" />}>
          <KeyRound className="size-4" /> Profile & security
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={pending}
          onClick={() => startTransition(() => logoutAction())}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />} Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const ticket = React.useRef(0)

  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  /** Debounced server search; stale responses are ignored. */
  const onQueryChange = (value: string) => {
    setQuery(value)
    if (timer.current) clearTimeout(timer.current)
    const term = value.trim()
    const current = ++ticket.current
    if (term.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    setLoading(true)
    timer.current = setTimeout(async () => {
      const response = await adminSearchAction({ q: term })
      if (current !== ticket.current) return
      setLoading(false)
      setResults(response.ok ? response.data ?? [] : [])
    }, 220)
  }

  const groups = results.reduce<Record<string, SearchResult[]>>((acc, result) => {
    ;(acc[result.group] ??= []).push(result)
    return acc
  }, {})

  return (
    <Dialog open={open} onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) onQueryChange("")
      }}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl" showCloseButton={false}>
        <DialogTitle className="sr-only">Search the admin</DialogTitle>
        <DialogDescription className="sr-only">Search pages, services, enquiries, media and administrators you can access.</DialogDescription>
        <Command shouldFilter={false} className="rounded-xl">
          <CommandInput value={query} onValueChange={onQueryChange} placeholder="Search pages, services, enquiries, media…" />
          <CommandList className="max-h-[22rem]">
            {query.trim().length >= 2 && !loading && <CommandEmpty>No matches in the modules you can access.</CommandEmpty>}
            {loading && (
              <div className="flex items-center gap-2 px-4 py-3 text-[13px] text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Searching…
              </div>
            )}
            {Object.entries(groups).map(([group, items]) => (
              <CommandGroup key={group} heading={group}>
                {items.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={item.href}
                    onSelect={() => {
                      onOpenChange(false)
                      onQueryChange("")
                      router.push(item.href)
                    }}
                    className="flex flex-col items-start gap-0"
                  >
                    <span className="text-[13px] font-medium text-ink">{item.title}</span>
                    {item.subtitle && <span className={cn("text-xs text-muted-foreground")}>{item.subtitle}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
