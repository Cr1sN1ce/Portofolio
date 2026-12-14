import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { readPageText, readSettings } from "@/content/database";
import { mediaUrl, safeUrl } from "./urls";

export function siteOrigin() {
  if (process.env.VERCEL_ENV === "preview") return null;
  const url=safeUrl(process.env.SITE_URL);
  return url ? new URL(url).origin : null;
}

export function localPath(locale:Locale,path:string) {
  return locale === routing.defaultLocale ? path : `/${locale}${path === "/" ? "" : path}`;
}

export function alternatePaths(path:string) {
  return Object.fromEntries([...routing.locales.map(locale=>[locale,localPath(locale,path)]),["x-default",path]]);
}

export function seo(locale:Locale,path:string,title:string,description:string,image?:string): Metadata {
  const origin=siteOrigin();
  const page=localPath(locale,path);
  const src=mediaUrl(image);
  return {
    title,description,
    ...(origin && {metadataBase:new URL(origin),alternates:{canonical:page,languages:alternatePaths(path)}}),
    robots: origin && process.env.PORTFOLIO_MODE !== "demo" ? undefined : {index:false,follow:false},
    openGraph:{type:"website",title,description,locale,alternateLocale:routing.locales.filter(value=>value!==locale), ...(origin && {url:page}), ...(src && (origin || src.startsWith("http")) && {images:[{url:src,alt:title}]})},
  };
}

export async function pageMetadata(params:Promise<{locale:string}>,page:string,path:string,titleKey:string,descriptionKey:string) {
  const {locale}=await params;
  if (!hasLocale(routing.locales,locale)) notFound();
  const [t,text,settings]=await Promise.all([getTranslations({locale}),readPageText(page,locale),readSettings()]);
  const heading=text.seoTitle || (page === "home" ? settings.seoTitle : `${text.title || t(titleKey)} | ${settings.seoTitle}`);
  const description=text.seoDescription || (page === "home" && settings.seoDescription) || text.body || t(descriptionKey);
  return seo(locale,path,heading,description.slice(0,200),settings.portrait);
}
