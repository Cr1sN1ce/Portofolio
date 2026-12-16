import { studioForms } from "./form-messages";
import type { Metadata } from "next";
import { preferences } from "./preferences";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { NextIntlClientProvider } from "next-intl";
import packageJson from "../../../package.json";
import labels from "./labels.json";
import "../fonts.css";
import "../globals.css";
import "./studio.css";
export const metadata: Metadata = { title: "N1ce Studio · "+packageJson.version, robots: { index: false, follow: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { locale, theme, density } = await preferences();
  const {product} = (await import(`@/i18n/messages/${locale}.json`)).default;
  return (
    <html
      lang={locale}
      data-mode={theme}
      data-density={density}
      className={GeistSans.variable + " " + GeistMono.variable + " studio"}
    >
      <body>
        <NextIntlClientProvider
          locale={locale}
          timeZone="Europe/Chisinau"
          messages={{ studio: labels[locale], forms: studioForms[locale], product }}
        >
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
