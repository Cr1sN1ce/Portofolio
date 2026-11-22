import { cache } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { publicClient } from "@/lib/supabase/public";

type Document = {
  id:string; title:string; locale:string; document_type:string; updated_at:string;
  media_assets:{mime:string; bytes:number};
};

const readDocuments = cache(async () => {
  const client = publicClient();
  if (!client) return [];
  try {
    const {data,error} = await client.from("cv_documents")
      .select("id,title,locale,document_type,updated_at,media_assets!inner(mime,bytes)")
      .eq("publication_status","published")
      .order("is_default",{ascending:false}).order("sort_order").order("id")
      .overrideTypes<Document[],{merge:false}>();
    return error ? [] : data;
  } catch {
    return [];
  }
});

export async function CvDownloads() {
  const docs = await readDocuments();
  if (!docs.length) return null;
  const [locale,t] = await Promise.all([getLocale(),getTranslations()]);
  const sorted = [...docs].sort((a,b) => Number(b.locale === locale) - Number(a.locale === locale));
  const links = sorted.map(cv => <li key={cv.id}>
    <a className="site-button secondary" href={`/downloads/cv/${cv.id}`}>{t("downloadCv")} · <span lang={cv.locale}>{cv.title}</span></a>
    <div className="technical"><span lang={cv.locale}>{cv.document_type}</span> · {cv.locale.toUpperCase()} · {cv.media_assets.mime === "application/pdf" ? "PDF" : "DOCX"} · {new Intl.NumberFormat(locale,{style:"unit",unit:"megabyte",maximumFractionDigits:2}).format(cv.media_assets.bytes/1e6)} · <time dateTime={cv.updated_at}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium"}).format(new Date(cv.updated_at))}</time></div>
  </li>);
  return <div className="cv-downloads">
    {docs.length > 1 ? <details><summary>{t("downloadCv")}</summary><ul>{links}</ul></details> : <ul>{links}</ul>}
  </div>;
}
