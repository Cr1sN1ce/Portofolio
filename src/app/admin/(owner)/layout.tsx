import { requireOwner } from "@/lib/supabase/owner";
import { Shell } from "@/components/admin/shell";
import { preferences } from "../preferences";
export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner();
  const [pref, messages] = await Promise.all([
    preferences(),
    owner.from("studio_alerts").select("id", { count: "exact", head: true }).eq("seen", false),
  ]);
  return (
    <Shell env={process.env.VERCEL_ENV || "local"} unread={messages.count ?? 0} pref={pref} locale={pref.locale}>
      {children}
    </Shell>
  );
}
