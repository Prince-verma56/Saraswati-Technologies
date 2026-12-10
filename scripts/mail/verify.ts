/**
 * Checks the transactional e-mail configuration and, with `--send`, delivers
 * one real message to the configured administrator address.
 *
 * Run: npx tsx --conditions=react-server scripts/mail/verify.ts [--send]
 *
 * Prints no credential. A failure prints the provider's own reason, so a wrong
 * App Password is obvious without the password itself ever being echoed.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { adminNotificationAddress, demoRecipient, emailDemoMode, isMailConfigured, mailFrom, sendMail, verifyMailTransport } =
    await import("@/lib/server/mail")

  // The password is deliberately never printed, in any form: its length and
  // shape are enough to identify it. Only whether one is present is reported.
  const hasPassword = Boolean(process.env.SMTP_PASSWORD?.trim())

  console.log("provider           :", process.env.MAIL_PROVIDER ?? "(none)")
  console.log("host / port        :", `${process.env.SMTP_HOST ?? "(none)"}:${process.env.SMTP_PORT ?? "(none)"}`)
  console.log("user               :", process.env.SMTP_USER || "(none)")
  console.log("app password       :", hasPassword ? "present" : "MISSING - paste it into .env.local")
  console.log("provider configured:", isMailConfigured())
  console.log("from               :", mailFrom() || "(none)")
  console.log("admin notifications:", adminNotificationAddress() || "(none)")
  console.log("demo mode          :", emailDemoMode() ? `ON - everything goes to ${demoRecipient()}` : "off - real recipients")

  const check = await verifyMailTransport()
  console.log("credentials        :", check.ok ? "accepted by the server" : `REJECTED - ${check.error}`)
  if (!check.ok) process.exit(1)

  if (!process.argv.includes("--send")) {
    console.log("\nPass --send to deliver a test message.")
    return
  }

  const to = emailDemoMode() ? demoRecipient() : adminNotificationAddress()
  const result = await sendMail({
    to,
    subject: "Saraswati Technologies - e-mail delivery test",
    text: [
      "This is a test from the Saraswati Technologies application.",
      "",
      "If you are reading it, SMTP delivery works and transactional e-mail",
      "(order confirmations, invoices, enquiry notifications) can be sent.",
      "",
      "No payment was taken and no order was created to produce this message.",
    ].join("\n"),
    html: `<!doctype html><html><body style="margin:0;background:#f4f7fd;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #dfe7f6;border-radius:18px;overflow:hidden">
<tr><td style="padding:22px 26px;background:linear-gradient(135deg,#1f7cf5,#12328f)">
<span style="color:#ffffff;font-size:16px;font-weight:700">Saraswati Technologies</span>
</td></tr>
<tr><td style="padding:26px">
<h1 style="margin:0 0 10px;font-size:19px;color:#0b1b3d">E-mail delivery works</h1>
<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#44506b">
This is a test from the application. Transactional e-mail - order confirmations,
invoices and enquiry notifications - can be delivered from this mailbox.</p>
<p style="margin:0;font-size:12.5px;line-height:1.6;color:#7a86a1">
No payment was taken and no order was created to produce this message.</p>
</td></tr></table></td></tr></table></body></html>`,
  })

  console.log("\ndelivery           :", result.ok ? "sent" : `FAILED - ${result.error}`)
  if (result.messageId) console.log("message id         :", result.messageId)
  if (!result.ok) process.exit(1)
  console.log(`\nCheck the inbox for ${to}.`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("verification failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
