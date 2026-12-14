import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteOrigin } from "@/lib/seo";

export default async function robots():Promise<MetadataRoute.Robots> {
  await connection();
  const origin=siteOrigin();
  if (process.env.VERCEL_ENV === "preview" || !origin || process.env.PORTFOLIO_MODE === "demo") return {rules:{userAgent:"*",disallow:"/"}};
  return {rules:{userAgent:"*",allow:"/"},sitemap:origin+"/sitemap.xml"};
}
