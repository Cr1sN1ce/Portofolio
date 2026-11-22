import { readSettings } from "@/content/database";
import { SocialLinks } from "./social-links";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { LocaleSelect, ThemeToggle } from "./preferences";

const links = [["/", "home"], ["/projects", "projects"], ["/about", "about"], ["/contact", "contact"]] as const;

export async function SiteHeader() {
  const t = await getTranslations();
  return <header className="site-header">
    <div className="container header-inner">
      <Link href="/" className="wordmark">N1ce<span>.</span></Link>
      <nav className="site-nav">{links.map(([href,key]) => <Link key={key} href={href}>{t(key)}</Link>)}</nav>
      <div className="preferences"><Suspense fallback={<span className="locale-placeholder" />}><LocaleSelect /></Suspense><ThemeToggle /></div>
    </div>
  </header>;
}

export async function SiteFooter() {
  const [t,settings] = await Promise.all([getTranslations(),readSettings()]);
  return <footer className="site-footer"><div className="container footer-inner">
    <Link href="/" className="wordmark">N1ce<span>.</span></Link>
    <span>Cr1s N1ce · {t("location")}</span>
    <SocialLinks settings={settings} surface="footer" />
  </div></footer>;
}
