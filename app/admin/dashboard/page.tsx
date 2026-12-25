import { redirect } from "next/navigation";
import { PortalDashboard } from "@/components/portal-dashboard";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "ADMIN") redirect("/dashboard");
  return <PortalDashboard initialUser={user} />;
}
