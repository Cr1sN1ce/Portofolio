import { getFormText } from "@/app/admin/form-messages";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { z } from "zod";
import { requireOwner } from "@/lib/supabase/owner";
import { mapProject, projectSelect } from "@/content/database";
import { ProjectDetail } from "@/components/site/project-detail";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";

export default async function Preview({ params, searchParams }: PageProps<"/admin/projects/[id]/preview">) {
  const tr = await getFormText();

  const [{ id }, { locale: requested }] = await Promise.all([params, searchParams]);
  const locale = typeof requested === "string" && hasLocale(routing.locales, requested) ? requested : "ru";
  const messages = (await import(`@/i18n/messages/${locale}.json`)).default;
  const client = await requireOwner();
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client
    .from("projects")
    .select(projectSelect)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<Parameters<typeof mapProject>[0], { merge: false }>();
  if (error) throw new Error(tr("m210"));
  if (!data) notFound();
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <p role="status">{tr("m211")}</p>
      <ProjectDetail project={mapProject(data)} previewLocale={locale} />
    </NextIntlClientProvider>
  );
}
