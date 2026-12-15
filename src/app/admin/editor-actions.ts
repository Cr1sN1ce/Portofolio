"use server";

import { removeAsset } from "@/lib/delete-media";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation } from "@/lib/supabase/owner";
import { writeProject } from "@/lib/studio-save";
import { slug } from "@/lib/admin-schema";

export async function saveProject(input: unknown, id?: string, expected?: string, removeIds: unknown = []) {
  const client = await checkMutation();
  const result = await writeProject(client, input, id, expected, removeIds);
  if ("error" in result) return { error: result.error };
  const removals = { data: result.removals };
  const issues = new Set<string>();
  for (const assetId of removals.data) {
    const issue = await removeAsset(client, assetId, true).catch(() => "delete");
    if (issue) issues.add(issue);
  }
  if (removals.data.length) revalidatePath("/studio/media");
  const warning = issues.size ? "&gallery=" + [...issues].join(",") : "";
  updateTag("portfolio");
  revalidatePath("/studio/projects");
  redirect(`/studio/projects/${result.data}?saved=1${warning}`);
}

export async function deleteProject(id: string, expected: string, form: FormData) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success || form.get("confirmation") !== "delete") return;
  const result = await client
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("updated_at", expected)
    .select("id")
    .maybeSingle();
  if (result.error || !result.data) redirect(`/studio/projects/${id}?conflict=1`);
  updateTag("portfolio");
  revalidatePath("/studio/projects");
  redirect("/studio/projects");
}

export async function addCategory(form: FormData) {
  const client = await checkMutation();
  const parsed = z
    .object({
      slug,
      name: z.string().trim().min(1).max(100),
      ro: z.string().trim().max(100).optional(),
      en: z.string().trim().max(100).optional(),
      ru: z.string().trim().max(100).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/studio/projects?category=invalid");
  const { slug: categorySlug, name, ...translations } = parsed.data;
  const localized_names = Object.fromEntries(Object.entries(translations).filter(([, value]) => value));
  const { error } = await client.from("categories").insert({ slug: categorySlug, name, localized_names });
  if (error) redirect("/studio/projects?category=invalid");
  updateTag("portfolio");
  revalidatePath("/studio/projects");
}
