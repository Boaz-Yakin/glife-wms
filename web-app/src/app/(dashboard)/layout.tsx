import * as React from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/AppSidebar"
import { TopHeader } from "@/components/TopHeader"
import { getClients } from "@/services/master.service"
import { getActiveClientAction } from "@/app/actions/client.actions"
import { getCurrentTenant } from "@/lib/tenant/context"
import { requireAuth } from "@/lib/auth/guard"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [{ data: clients }, activeClientId, tenant, authUser] = await Promise.all([
    getClients(),
    getActiveClientAction(),
    getCurrentTenant(),
    requireAuth().catch(() => null),
  ])

  const isPlatformSuperAdmin = authUser?.role === "SUPER_ADMIN"

  return (
    <SidebarProvider>
      <AppSidebar tenant={tenant} isPlatformSuperAdmin={isPlatformSuperAdmin} />
      <SidebarInset>
        <TopHeader tenant={tenant} clients={clients || []} activeClientId={activeClientId} />
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
