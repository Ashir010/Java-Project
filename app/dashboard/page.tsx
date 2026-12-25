import { redirect } from "next/navigation";
import { PortalDashboard } from "@/components/portal-dashboard";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  return <PortalDashboard initialUser={user} />;
}
