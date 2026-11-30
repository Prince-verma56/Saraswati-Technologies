"use client"

import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const inquirySchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Please provide a valid work email address"),
  deploymentPreference: z.enum(["cloud", "on-premises", "not-sure"], {
    message: "Please select a deployment option",
  }),
  message: z.string().min(10, "Message must provide at least 10 characters of detail"),
  termsAccepted: z.literal(true, {
    message: "You must acknowledge the support terms",
  }),
})

type InquiryFormData = z.infer<typeof inquirySchema>

export function FormDemo() {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<InquiryFormData>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      fullName: "",
      email: "",
      deploymentPreference: "cloud",
      message: "",
      termsAccepted: false as unknown as true,
    },
  })

  const onSubmit = async (data: InquiryFormData) => {
    // Simulate frontend validation response
    await new Promise((resolve) => setTimeout(resolve, 600))
    toast.success("Validation Succeeded (Demo UI)", {
      description: `Inquiry validated for ${data.fullName} (${data.deploymentPreference}). No backend persistence in Phase 01.`,
    })
    reset()
  }

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg text-ink font-semibold">
          Form Architecture: React Hook Form + Zod
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          Type-safe client validation ensuring accessible field states, aria-invalid attributes, and clear error messaging.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="fullName" className="text-xs font-medium text-ink">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input
                id="fullName"
                placeholder="e.g. Ajay Sharma"
                {...register("fullName")}
                aria-invalid={!!errors.fullName}
              />
              {errors.fullName && (
                <p className="text-xs text-destructive">{errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-ink">
                Work Email <span className="text-destructive">*</span>
              </label>
              <Input
                id="email"
                type="email"
                placeholder="ajay@company.com"
                {...register("email")}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deploymentPreference" className="text-xs font-medium text-ink">
              SAP Deployment Preference <span className="text-destructive">*</span>
            </label>
            <Select
              defaultValue="cloud"
              onValueChange={(val) =>
                setValue("deploymentPreference", val as "cloud" | "on-premises" | "not-sure")
              }
            >
              <SelectTrigger id="deploymentPreference" className="w-full">
                <SelectValue placeholder="Select deployment environment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cloud">SAP Cloud Server (Remote Access)</SelectItem>
                <SelectItem value="on-premises">SAP On-Premises Server</SelectItem>
                <SelectItem value="not-sure">Unsure / Need Architecture Assessment</SelectItem>
              </SelectContent>
            </Select>
            {errors.deploymentPreference && (
              <p className="text-xs text-destructive">{errors.deploymentPreference.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="message" className="text-xs font-medium text-ink">
              Requirements / SAP Environment Needs <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="message"
              rows={3}
              placeholder="Describe your user seats, SAP version requirement, or migration timeline..."
              {...register("message")}
              aria-invalid={!!errors.message}
            />
            {errors.message && (
              <p className="text-xs text-destructive">{errors.message.message}</p>
            )}
          </div>

          <div className="flex items-start gap-2 pt-1">
            <Controller
              name="termsAccepted"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="termsAccepted"
                  checked={field.value === true}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <label htmlFor="termsAccepted" className="text-xs text-muted-foreground leading-snug cursor-pointer">
              I acknowledge that charges are for technical support services and access operates under verified SAP licensing terms.
            </label>
          </div>
          {errors.termsAccepted && (
            <p className="text-xs text-destructive">{errors.termsAccepted.message}</p>
          )}
        </CardContent>

        <CardFooter className="flex justify-between items-center border-t border-border pt-4 bg-surface-soft/50">
          <span className="text-xs text-muted-foreground">Frontend validation only • Demo mode</span>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Validating..." : "Submit Test Inquiry"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
