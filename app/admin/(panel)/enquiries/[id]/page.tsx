import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Building2, Mail, MapPin, MessageSquareText, Phone } from "lucide-react"
import { EnquiryNoteForm, EnquiryStatusControls } from "@/components/admin/enquiries/enquiry-actions"
import { AccessDenied, DetailList, PageHeader, Panel, StatusBadge } from "@/components/admin/ui/primitives"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { ENQUIRY_STATUS_LABELS } from "@/lib/admin/validation/enquiry"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getEnquiryDetail } from "@/lib/server/services/enquiry-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Enquiry" }

export default async function EnquiryDetailPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "enquiries.view")) return <AccessDenied what="enquiries" />
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const detail = await getEnquiryDetail(id)
  if (!detail) notFound()
  const { enquiry, notes, events } = detail
  const now = new Date()
  const telHref = enquiry.phone ? `tel:${enquiry.phone.replace(/[^+\d]/g, "")}` : null

  return (
    <>
      <PageHeader
        title={enquiry.fullName}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Enquiries", href: "/admin/enquiries" }, { label: enquiry.reference }]}
        meta={
          <>
            <span className="font-mono text-[13px] font-semibold text-muted-foreground">{enquiry.reference}</span>
            <StatusBadge status={enquiry.status} />
            <span className="text-xs text-muted-foreground">Received {formatDateTime(enquiry.createdAt)}</span>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Message">
            <div className="flex gap-3">
              <MessageSquareText aria-hidden="true" className="mt-1 size-4 shrink-0 text-[#9aa4b8]" />
              <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-ink">{enquiry.message}</p>
            </div>
            {enquiry.interest && (
              <p className="mt-4 rounded-lg bg-[#f4f7fc] px-3 py-2 text-[13px] text-body">
                <span className="font-semibold text-ink">Interest:</span> {enquiry.interest}
              </p>
            )}
          </Panel>

          <Panel title="Internal notes" description="Visible only to administrators. Not included in exports or the audit log.">
            {can(admin, "enquiries.edit") && <EnquiryNoteForm id={enquiry.id} />}
            {notes.length === 0 ? (
              <p className="mt-4 text-[13px] text-muted-foreground">No notes yet.</p>
            ) : (
              <ol className="mt-5 space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl border border-[#e8edf5] bg-[#fbfcfe] p-3.5">
                    <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-ink">{note.body}</p>
                    <p className="mt-2 text-[11.5px] text-muted-foreground">
                      {note.authorName} · <span title={formatDateTime(note.createdAt)}>{formatRelative(note.createdAt, now)}</span>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Status history">
            <ol className="relative space-y-4 border-l border-[#e3e8f2] pl-5">
              {events.map((event) => (
                <li key={event.id} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.6rem] top-1 size-2.5 rounded-full border-2 border-white bg-primary ring-1 ring-primary/30" />
                  <p className="text-[13px] text-ink">
                    {event.fromStatus ? (
                      <>
                        {ENQUIRY_STATUS_LABELS[event.fromStatus]} → <span className="font-semibold">{ENQUIRY_STATUS_LABELS[event.toStatus]}</span>
                      </>
                    ) : (
                      <span className="font-semibold">Received ({ENQUIRY_STATUS_LABELS[event.toStatus]})</span>
                    )}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {event.changedByName} · {formatDateTime(event.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Panel title="Contact">
            <div className="space-y-2.5 text-[13.5px]">
              <a href={`mailto:${enquiry.email}`} className="flex items-center gap-2.5 break-all text-primary hover:underline">
                <Mail className="size-4 shrink-0 text-[#9aa4b8]" /> {enquiry.email}
              </a>
              {telHref && (
                <a href={telHref} className="flex items-center gap-2.5 text-primary hover:underline">
                  <Phone className="size-4 shrink-0 text-[#9aa4b8]" /> {enquiry.phone}
                </a>
              )}
              {enquiry.company && (
                <p className="flex items-center gap-2.5 text-ink">
                  <Building2 className="size-4 shrink-0 text-[#9aa4b8]" /> {enquiry.company}
                </p>
              )}
              {/* Empty on enquiries received before the form asked for a
                  location, so the line is omitted rather than shown blank. */}
              {enquiry.country && (
                <p className="flex items-center gap-2.5 text-ink">
                  <MapPin className="size-4 shrink-0 text-[#9aa4b8]" />
                  {enquiry.state ? `${enquiry.state}, ${enquiry.country}` : enquiry.country}
                </p>
              )}
            </div>
          </Panel>
          <Panel title="Details">
            <DetailList
              items={[
                { label: "Status", value: <StatusBadge status={enquiry.status} /> },
                { label: "Received", value: formatDateTime(enquiry.createdAt) },
                { label: "Source", value: enquiry.sourcePage || "Contact form" },
                ...(enquiry.closedAt ? [{ label: "Closed", value: formatDateTime(enquiry.closedAt) }] : []),
              ]}
            />
          </Panel>
          {(can(admin, "enquiries.edit") || can(admin, "enquiries.delete")) && (
            <Panel title="Actions">
              <EnquiryStatusControls id={enquiry.id} status={enquiry.status} reference={enquiry.reference} canEdit={can(admin, "enquiries.edit")} canDelete={can(admin, "enquiries.delete")} />
            </Panel>
          )}
        </aside>
      </div>
    </>
  )
}
