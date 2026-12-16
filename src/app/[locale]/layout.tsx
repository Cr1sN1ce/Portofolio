import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader, SiteFooter } from "@/components/site/chrome";
import { Themes } from "@/components/site/preferences";
import "../fonts.css";
import "../globals.css";
import "../showcase.css";

export function generateStaticParams() {
  return routing.locales.map(locale => ({locale}));
}

export default async function Layout({children, params}: LayoutProps<"/[locale]">) {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t,messages] = await Promise.all([getTranslations(),getMessages()]);
  const clientKeys = ["language","theme","previous","next","screenshots","close","name","email","message","send","delivered","failed","type","product"];
  const clientMessages = Object.fromEntries(clientKeys.map(key => [key,messages[key]]));
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="portfolio">
        <NextIntlClientProvider messages={clientMessages}>
          <Themes>
            <a className="skip-link" href="#main">{t("skip")}</a>
            <SiteHeader />
            <main id="main">{children}</main>
            <SiteFooter />
          </Themes>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
