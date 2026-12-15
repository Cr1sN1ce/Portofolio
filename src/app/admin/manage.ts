"use server";
import { checkMutation } from "@/lib/supabase/owner";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { placement } from "@/lib/placements";
export async function saveLinks(input: unknown) {
  const db = await checkMutation();
  const v = z.array(placement).max(24).safeParse(input);
  if (!v.success) return false;
  const { error } = await db.rpc("replace_studio_links", {
    items: v.data.map((row, position) => ({ ...row, position })),
  });
  if (error) return false;
  updateTag("portfolio");
  revalidatePath("/studio/links");
  return true;
}
export async function readAlerts(form: FormData) {
  const db = await checkMutation();
  const id = form.get("mark");
  const q = db.from("studio_alerts").update({ seen: true }).eq("seen", false);
  const result = id === "all" ? await q : await q.eq("id", z.coerce.number().int().positive().parse(id));
  if (result.error) throw Error("Не удалось отметить уведомление");
  revalidatePath("/studio", "layout");
}
