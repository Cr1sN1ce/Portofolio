import { getFormText } from "@/app/admin/form-messages";
import { assetUrl } from "@/content/database";
import { assetHref } from "@/lib/urls";
import { PortraitSettings } from "@/components/admin/portrait-settings";
import { requireOwner } from "@/lib/supabase/owner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { readSocialLinks } from "@/lib/social-links";
import { saveSettings } from "../../content-actions";

export default async function Settings({ searchParams }: PageProps<"/admin/settings">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const [settings, assets, query] = await Promise.all([
    client.from("site_settings").select("value,portrait_asset_id").eq("key", "site").maybeSingle(),
    client
      .from("media_assets")
      .select("id,alt,object_path,url")
      .eq("kind", "image")
      .order("created_at", { ascending: false }),
    searchParams,
  ]);
  if (settings.error || assets.error) throw new Error(tr("m164"));
  const fields = [
    ["email", "Email", "email"],
    ["phone", tr("m165"), "tel"],
    ["github", "GitHub", "url"],
    ["linkedin", "LinkedIn", "url"],
    ["telegram", "Telegram", "url"],
    ["instagram", "Instagram", "url"],
    ["seoTitle", tr("m166"), "text"],
  ];
  const value = (key: string) => String(settings.data?.value?.[key] ?? (key === "seoTitle" ? "Cr1s N1ce" : ""));
  return (
    <section className="admin-panel">
      <h1>{tr("m167")}</h1>
      {query.saved && <p role="status">{tr("m168")}</p>}
      {query.failed && <p role="alert">{query.failed === "social" ? tr("m169") : tr("m170")}</p>}
      <section className="admin-panel" aria-labelledby="portrait-settings">
        <h2 id="portrait-settings">{tr("m171")}</h2>
        {query.portraitSaved && <p role="status">{tr("m172")}</p>}
        {query.portraitError && <p role="alert">{tr("m173")}</p>}
        <PortraitSettings
          key={settings.data?.portrait_asset_id ?? "original"}
          currentId={settings.data?.portrait_asset_id ?? ""}
          assets={assets.data.flatMap((asset) => {
            const src = assetHref(assetUrl(asset), true);
            return src ? [{ id: asset.id, src, label: asset.alt || asset.object_path || src }] : [];
          })}
        />
      </section>
      <form className="admin-form" action={saveSettings}>
        <div className="admin-grid">
          {fields.map(([key, label, type]) => (
            <label className="field" key={key}>
              {label}
              <Input type={type} name={key} defaultValue={value(key)} required={key === "seoTitle"} />
            </label>
          ))}
        </div>
        <label className="field">
          {tr("m174")}
          <Textarea
            name="socialLinks"
            rows={3}
            maxLength={17000}
            aria-describedby="social-format"
            defaultValue={readSocialLinks(settings.data?.value?.socialLinks)
              .map((link) => `${link.label} | ${link.url}`)
              .join("\n")}
          />
        </label>
        <p id="social-format">{tr("m175")}</p>
        <label className="field">
          {tr("m176")}
          <Textarea name="seoDescription" maxLength={200} defaultValue={value("seoDescription")} />
        </label>
        <Button type="submit">{tr("m74")}</Button>
      </form>
    </section>
  );
}
