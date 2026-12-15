"use server";

import { updateTag, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation } from "@/lib/supabase/owner";
import { pageFields } from "@/lib/page-fields";
import { validLink } from "@/lib/studio-links";
import { linkedinProfileUrl, parseSocialLinks } from "@/lib/social-links";
import { locales, webUrl } from "@/lib/admin-schema";

export async function savePage(form: FormData) {
  const client = await checkMutation();
  const input = Object.fromEntries(form);
  const parsed = z.object({ page_id: z.uuid(), locale: z.enum(locales) }).safeParse(input);
  if (!parsed.success) redirect("/studio/pages?failed=1");
  const { page_id, locale } = parsed.data;
  const { data: page, error: pageError } = await client
    .from("pages")
    .select("slug")
    .eq("id", page_id)
    .maybeSingle();
  if (pageError || !page) redirect("/studio/pages?failed=1");
  const present: Record<string, string> = {};
  for (const field of pageFields) {
    if ("page" in field && field.page !== page.slug) continue;
    const value = z
      .string()
      .trim()
      .max(field.max)
      .safeParse(input[field.key] ?? "");
    if (!value.success) redirect("/studio/pages?failed=1");
    if (value.data) present[field.key] = value.data;
  }
  const { error } = await client.from("page_translations").upsert({ page_id, locale, content: present });
  if (error) redirect("/studio/pages?failed=1");
  updateTag("portfolio");
  revalidatePath("/studio/pages");
  redirect("/studio/pages?saved=1");
}

export async function saveSettings(form: FormData) {
  const client = await checkMutation();
  const emptyOrUrl = z.union([z.literal(""), webUrl]);
  const schema = z.object({
    email: z.union([z.literal(""), z.email().max(254)]),
    phone: z.string().regex(/^\+?[\d\s()-]{0,24}$/),
    github: emptyOrUrl.refine((v) => !v || validLink("github", v)),
    telegram: emptyOrUrl.refine((v) => !v || validLink("telegram", v)),
    instagram: emptyOrUrl,
    linkedin: z.string().trim().max(2048),
    socialLinks: z.string().max(17000),
    seoTitle: z.string().trim().min(1).max(100),
    seoDescription: z.string().trim().max(200),
  });
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/studio/settings?failed=1");
  const { linkedin, socialLinks, ...value } = parsed.data;
  const profile = linkedin ? linkedinProfileUrl(linkedin) : "";
  const additional = parseSocialLinks(socialLinks);
  if (profile === undefined || additional === null) redirect("/studio/settings?failed=social");
  const { error } = await client
    .from("site_settings")
    .upsert(
      { key: "site", value: { ...value, linkedin: profile, socialLinks: additional } },
      { onConflict: "key" },
    );
  if (error) redirect("/studio/settings?failed=1");
  updateTag("portfolio");
  revalidatePath("/studio/settings");
  redirect("/studio/settings?saved=1");
}

export async function savePortrait(form: FormData) {
  const client = await checkMutation();
  const portrait = z.union([z.literal(""), z.uuid()]).safeParse(form.get("portrait_asset_id"));
  if (!portrait.success) redirect("/studio/settings?portraitError=1");

  if (portrait.data) {
    const { data, error } = await client
      .from("media_assets")
      .select("id")
      .eq("id", portrait.data)
      .eq("kind", "image")
      .maybeSingle();
    if (error || !data) redirect("/studio/settings?portraitError=1");
  }

  const { error } = await client
    .from("site_settings")
    .upsert({ key: "site", portrait_asset_id: portrait.data || null }, { onConflict: "key" });
  if (error) redirect("/studio/settings?portraitError=1");

  updateTag("portfolio");
  revalidatePath("/studio/settings");
  redirect("/studio/settings?portraitSaved=1");
}

export async function updateMessageStatus(id: string, form: FormData) {
  const client = await checkMutation();
  const status = z.enum(["new", "read", "archived"]).safeParse(form.get("status"));
  if (!status.success || !z.uuid().safeParse(id).success) redirect("/studio?inboxError=1");
  const { data, error } = await client
    .from("contact_messages")
    .update({ status: status.data })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/studio?inboxError=1");
  revalidatePath("/studio");
}

export async function deleteMessage(id: string, form: FormData) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "delete") redirect("/studio?inboxError=1");
  const { data, error } = await client
    .from("contact_messages")
    .delete()
    .eq("id", id)
    .eq("status", "archived")
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/studio?inboxError=1");
  revalidatePath("/studio");
}
