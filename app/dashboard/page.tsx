import { redirect } from "next/navigation";
import { PortalDashboard } from "@/components/portal-dashboard";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/admin/dashboard");
  return <PortalDashboard initialUser={user} />;
}
