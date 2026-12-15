import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { pageFields } from "@/lib/page-fields";
import { locales } from "@/lib/admin-schema";
import { savePage } from "../../content-actions";

export default async function Pages({ searchParams }: PageProps<"/admin/pages">) {
  const tr = await getFormText();

  const titles: Record<string, string> = { home: tr("m133"), about: tr("m134"), contact: tr("m135") };
  const client = await requireOwner();
  const [{ data, error }, query] = await Promise.all([
    client.from("pages").select("id,slug,page_translations(locale,content)").order("slug"),
    searchParams,
  ]);
  if (error) throw new Error(tr("m136"));
  return (
    <section className="admin-panel">
      <h1>{tr("m137")}</h1>
      {query.saved && <p role="status">{tr("m138")}</p>}
      {query.failed && <p role="alert">{tr("m139")}</p>}
      <p>{tr("m140")}</p>
      {data.map((page) => (
        <div key={page.id}>
          <h2>{titles[page.slug] ?? page.slug}</h2>
          {locales.map((locale) => {
            const content = page.page_translations.find((t) => t.locale === locale)?.content;
            const field = (name: string) => (typeof content?.[name] === "string" ? content[name] : "");
            return (
              <details key={locale} className="admin-editor-row">
                <summary>{locale.toUpperCase()}</summary>
                <form className="admin-form" action={savePage}>
                  <input type="hidden" name="page_id" value={page.id} />
                  <input type="hidden" name="locale" value={locale} />
                  {pageFields
                    .filter((item) => !("page" in item) || item.page === page.slug)
                    .map((item) => (
                      <label key={item.key} className="field">
                        {item.label}
                        {"multiline" in item ? (
                          <Textarea name={item.key} defaultValue={field(item.key)} maxLength={item.max} rows={4} />
                        ) : (
                          <Input name={item.key} defaultValue={field(item.key)} maxLength={item.max} />
                        )}
                      </label>
                    ))}
                  <Button type="submit">
                    {tr("m74")} {locale.toUpperCase()}
                  </Button>
                </form>
              </details>
            );
          })}
        </div>
      ))}
    </section>
  );
}
