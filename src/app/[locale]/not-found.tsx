import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export default async function NotFound() {
  const t = await getTranslations();
  return <section className="container section"><p className="technical">404</p><h1 className="page-title">{t("missing")}</h1><Link className="site-button primary" href="/projects">{t("back")}</Link></section>;
}
