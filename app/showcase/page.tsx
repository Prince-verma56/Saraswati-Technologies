import type { Metadata } from "next"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Section } from "@/components/layout/section"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FormDemo } from "@/components/showcase/form-demo"
import { GsapMotionDemo } from "@/components/showcase/gsap-motion-demo"
import { OverlayDemo } from "@/components/showcase/overlay-demo"
import Folder from "@/components/Folder"
import { Server, ArrowRight, CheckCircle2 } from "lucide-react"

export const metadata: Metadata = {
  title: "Component Showcase & Design Foundation",
  description: "Phase 01 visual design system and component primitives verification for Saraswati Technologies.",
}

export default function ShowcasePage() {
  return (
    <main className="min-h-screen bg-background py-10">
      <Container>
        {/* Top Navigation & Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-8 border-b border-border gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="text-primary border-primary/30 bg-primary/5">
                Phase 01 Delivery
              </Badge>
              <Badge variant="secondary" className="text-muted-foreground">
                Next.js 16 + React 19 + Tailwind v4
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Design System & Component Foundation
            </h1>
            <p className="text-sm text-body mt-1">
              Live interactive verification of tokens, primitives, responsive layout, GSAP/Motion, and accessibility.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" render={<Link href="/" />}>
              Return to Project Root
            </Button>
            <Button size="sm" className="gap-1.5" render={<a href="#primitives" />}>
              <span>Explore Primitives</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Section 1: Color Tokens & Brand Aesthetics */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">1. Brand Tokens & Chromatic Palette</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            <div className="p-4 rounded-xl border border-border bg-[#F7F9FF] shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#F7F9FF</span>
              <span className="text-xs font-semibold text-ink">Canvas</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Light, airy backdrop</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#FFFFFF] shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#FFFFFF</span>
              <span className="text-xs font-semibold text-ink">Surface / Card</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Primary content surface</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#EEF3FF] shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#EEF3FF</span>
              <span className="text-xs font-semibold text-ink">Surface-Soft</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Tonal accents & tags</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#176BFF] text-white shadow-xs">
              <span className="block text-xs font-mono opacity-80 mb-1">#176BFF</span>
              <span className="text-xs font-semibold">Primary Blue</span>
              <span className="block text-[11px] opacity-80 mt-0.5">Enterprise action color</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#102B75] text-white shadow-xs">
              <span className="block text-xs font-mono opacity-80 mb-1">#102B75</span>
              <span className="text-xs font-semibold">Deep Navy</span>
              <span className="block text-[11px] opacity-80 mt-0.5">Architectural contrast</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#7356F5] text-white shadow-xs">
              <span className="block text-xs font-mono opacity-80 mb-1">#7356F5</span>
              <span className="text-xs font-semibold">Violet Accent</span>
              <span className="block text-[11px] opacity-80 mt-0.5">Editorial highlights</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#111A3A] text-white shadow-xs">
              <span className="block text-xs font-mono opacity-80 mb-1">#111A3A</span>
              <span className="text-xs font-semibold">Ink / Headings</span>
              <span className="block text-[11px] opacity-80 mt-0.5">High-contrast text</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-white shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#38435F</span>
              <span className="text-xs font-semibold text-[#38435F]">Body Text</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Readable body copy</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-white shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#68738C</span>
              <span className="text-xs font-semibold text-[#68738C]">Muted Text</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Labels & metadata</span>
            </div>
            <div className="p-4 rounded-xl border border-border bg-[#DCE5F6] shadow-xs">
              <span className="block text-xs font-mono text-muted-foreground mb-1">#DCE5F6</span>
              <span className="text-xs font-semibold text-ink">Border Subtle</span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">Delicate structural lines</span>
            </div>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 2: Buttons & Variants */}
        <Section spacing="sm" id="primitives">
          <h2 className="text-lg font-semibold text-ink mb-4">2. Button Variants & Interaction States</h2>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="default">Primary Default</Button>
              <Button variant="secondary">Secondary Soft</Button>
              <Button variant="outline">Outline Border</Button>
              <Button variant="ghost">Ghost Action</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Inline Link</Button>
              <Button disabled>Disabled State</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="xs">Extra Small (xs)</Button>
              <Button size="sm">Small (sm)</Button>
              <Button size="default">Default Size</Button>
              <Button size="lg">Large CTA (lg)</Button>
            </div>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 3: Badges & Status Chips */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">3. Badges & Source Deployment Taxonomy</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="default">Primary Badge</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Verified Architecture</Badge>
            <Badge variant="destructive">Urgent Alert</Badge>
            <span className="h-4 w-px bg-border mx-1" />
            <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/15">
              SAP Cloud Server
            </Badge>
            <Badge className="bg-secondary text-secondary-foreground border-border">
              SAP On-Premises Server
            </Badge>
            <Badge className="bg-accent/10 text-accent border-accent/20">
              Basis Support 24x7x365
            </Badge>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 4: Interactive Overlays */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">4. Dialogs, Drawers & Popovers</h2>
          <OverlayDemo />
        </Section>

        <Separator className="my-6" />

        {/* Section 5: Cards & Product Card Prototype */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">5. Cards & Editorial Layout Primitives</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Product Card Prototype */}
            <Card className="border border-border bg-card shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="outline" className="text-primary border-primary/20 text-xs">
                    Cloud Server
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">ID: c192291847</span>
                </div>
                <CardTitle className="text-base font-semibold text-ink">
                  SAP S/4HANA Cloud Remote Access
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground line-clamp-2">
                  Dedicated remote server instance with Basis technical support and high-performance I/O for enterprise workloads.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="p-3 bg-surface-soft rounded-lg text-xs space-y-1.5">
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Delivery SLA:</span>
                    <span className="font-medium text-ink">Product-specific (today)</span>
                  </div>
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Support Scope:</span>
                    <span className="font-medium text-ink">Basis 24x7x365</span>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Verified Pricing Policy:</span>
                  <span className="text-sm font-semibold text-ink">Quote upon configuration</span>
                </div>
              </CardContent>
              <CardFooter className="flex gap-2 border-t border-border pt-3">
                <Button variant="outline" size="sm" className="w-full">
                  View Details
                </Button>
                <Button size="sm" className="w-full">
                  Request Pricing
                </Button>
              </CardFooter>
            </Card>

            {/* Architecture Feature Card */}
            <Card className="border border-border bg-card shadow-sm">
              <CardHeader>
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-2">
                  <Server className="size-4" />
                </div>
                <CardTitle className="text-base font-semibold text-ink">
                  Managed Infrastructure
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  High-availability infrastructure engineered specifically for memory-intensive SAP HANA databases and ERP modules.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-body">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-primary shrink-0" />
                  <span>Verified 99.9% uptime uptime targets</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-primary shrink-0" />
                  <span>On-premises & multi-cloud hybrid flexibility</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-primary shrink-0" />
                  <span>Daily automated backup routines</span>
                </div>
              </CardContent>
            </Card>

            {/* Skeleton Loading Card State */}
            <Card className="border border-border bg-card shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between mb-2">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                <Skeleton className="h-16 w-full rounded-lg" />
              </CardContent>
              <CardFooter className="flex gap-2 border-t border-border pt-3">
                <Skeleton className="h-8 w-1/2 rounded-md" />
                <Skeleton className="h-8 w-1/2 rounded-md" />
              </CardFooter>
            </Card>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 6: Form Architecture */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">6. Form Controls & Validation Architecture</h2>
          <div className="max-w-2xl">
            <FormDemo />
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 7: Tabs & Accordion */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">7. Tabs & Content Organization</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <Tabs defaultValue="scope" className="w-full">
                <TabsList className="w-full grid grid-cols-3">
                  <TabsTrigger value="scope">Support Scope</TabsTrigger>
                  <TabsTrigger value="licensing">Licensing</TabsTrigger>
                  <TabsTrigger value="timings">Timings</TabsTrigger>
                </TabsList>
                <TabsContent value="scope" className="p-4 rounded-lg bg-surface-soft border border-border mt-3 text-xs text-body space-y-2">
                  <p className="font-semibold text-ink">Basis Component Support Only</p>
                  <p>
                    Technical support is limited to SAP Basis administration, system availability, network connectivity, and user access. The company does not solve IMG customization issues or provide training.
                  </p>
                </TabsContent>
                <TabsContent value="licensing" className="p-4 rounded-lg bg-surface-soft border border-border mt-3 text-xs text-body space-y-2">
                  <p className="font-semibold text-ink">SAP NCL Licensing Model</p>
                  <p>
                    Systems operate strictly under SAP NCL license guidelines. All trademarks belong to their respective holders. The company does not sell or distribute SAP copyrighted materials.
                  </p>
                </TabsContent>
                <TabsContent value="timings" className="p-4 rounded-lg bg-surface-soft border border-border mt-3 text-xs text-body space-y-2">
                  <p className="font-semibold text-ink">24x7x365 Availability</p>
                  <p>
                    Monitoring and technical support operations run continuously 365 days a year to support mission-critical enterprise environments.
                  </p>
                </TabsContent>
              </Tabs>
            </div>

            <div>
              <Accordion className="w-full">
                <AccordionItem value="item-1">
                  <AccordionTrigger className="text-sm font-medium text-ink">
                    What does the service charge cover?
                  </AccordionTrigger>
                  <AccordionContent className="text-xs text-muted-foreground">
                    Charges are for technical support and managed remote infrastructure availability, not for proprietary SAP software licenses.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-2">
                  <AccordionTrigger className="text-sm font-medium text-ink">
                    What deployment models are supported?
                  </AccordionTrigger>
                  <AccordionContent className="text-xs text-muted-foreground">
                    Saraswati Technologies supports both SAP Cloud Servers (remote access) and SAP On-Premises Server environments.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-3">
                  <AccordionTrigger className="text-sm font-medium text-ink">
                    How is delivery fulfilled?
                  </AccordionTrigger>
                  <AccordionContent className="text-xs text-muted-foreground">
                    Delivery timelines depend strictly on the selected product configuration (ranging from same-day provisioning to 1-2 hours).
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 8: Data Table Preview */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">8. Enterprise Data Table Primitive</h2>
          <div className="rounded-xl border border-border overflow-hidden bg-card">
            <Table>
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead className="w-[120px] text-xs font-semibold text-ink">Deployment</TableHead>
                  <TableHead className="text-xs font-semibold text-ink">Product Family / Title</TableHead>
                  <TableHead className="text-xs font-semibold text-ink">Support Tier</TableHead>
                  <TableHead className="text-xs font-semibold text-ink">Provisioning SLA</TableHead>
                  <TableHead className="text-right text-xs font-semibold text-ink">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-xs">
                <TableRow>
                  <TableCell>
                    <Badge variant="outline" className="text-primary text-[10px]">Cloud</Badge>
                  </TableCell>
                  <TableCell className="font-medium text-ink">SAP S/4HANA Public Cloud</TableCell>
                  <TableCell className="text-muted-foreground">24x7 Basis Managed</TableCell>
                  <TableCell className="text-muted-foreground">Product-specific (today)</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary" className="text-[10px]">Active</Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>
                    <Badge variant="outline" className="text-ink text-[10px]">On-Premises</Badge>
                  </TableCell>
                  <TableCell className="font-medium text-ink">SAP ERP 6.0 EHP8 on HANA</TableCell>
                  <TableCell className="text-muted-foreground">Dedicated Basis Support</TableCell>
                  <TableCell className="text-muted-foreground">1-2 hours</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary" className="text-[10px]">Active</Badge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>
                    <Badge variant="outline" className="text-primary text-[10px]">Cloud</Badge>
                  </TableCell>
                  <TableCell className="font-medium text-ink">SAP Signavio Process Transformation</TableCell>
                  <TableCell className="text-muted-foreground">Cloud Connectivity Support</TableCell>
                  <TableCell className="text-muted-foreground">Upon confirmation</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary" className="text-[10px]">Active</Badge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Section>

        <Separator className="my-6" />

        {/* Section 9: Animation & Reduced Motion Verification */}
        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-4">9. Animation Engine & Accessibility Bounds</h2>
          <div className="max-w-2xl">
            <GsapMotionDemo />
          </div>
        </Section>

        <Separator className="my-6" />

        <Section spacing="sm">
          <h2 className="text-lg font-semibold text-ink mb-2">10. Interactive Folder Component</h2>
          <p className="mb-5 max-w-2xl text-sm text-body">
            Interactive folder navigation is available here for component review and is kept out of the product catalogue flow.
          </p>
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-border bg-surface-soft/50 p-8">
            <Folder
              label="Showcase folder"
              items={[
                { title: "ERP Solutions", description: "Product family" },
                { title: "Database & Platform", description: "Product family" },
                { title: "Analytics & BI", description: "Product family" },
              ]}
              size={0.8}
              color="#176bff"
              paperColor="#ffffff"
              theme="light"
              variant="solid"
              openOn="click"
              draggable={false}
              zoomOnClick={false}
              intro
              open={undefined}
              onOpenChange={undefined}
              onItemClick={undefined}
              onItemDrop={undefined}
              style={undefined}
            >
              <></>
            </Folder>
          </div>
        </Section>

        {/* Footer Notes */}
        <div className="mt-12 p-6 rounded-xl border border-border bg-surface-soft text-center">
          <p className="text-xs text-muted-foreground">
            Phase 01 complete. Core primitives and layout tokens are verified.
            Homepage and marketing navigation will be built in subsequent approved phases.
          </p>
        </div>
      </Container>
    </main>
  )
}
