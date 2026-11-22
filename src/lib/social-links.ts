import { safeUrl } from "./urls";

export type SocialLink = { label: string; url: string };

export function linkedinProfileUrl(value: string | undefined): string | undefined {
  const href = safeUrl(value);
  if (!href) return;
  const url = new URL(href);
  if (url.protocol !== "https:" || url.port || !["linkedin.com", "www.linkedin.com"].includes(url.hostname)) return;
  const profile = url.pathname.match(/^\/in\/([^/]+)\/?$/)?.[1];
  if (!profile) return;
  try {
    if (!/^[\p{L}\p{N}-]+$/u.test(decodeURIComponent(profile))) return;
  } catch {
    return;
  }
  return `https://www.linkedin.com/in/${profile}/`;
}

function customLink(value: unknown): SocialLink | undefined {
  if (!value || typeof value !== "object" || !("label" in value) || !("url" in value)) return;
  const {label, url} = value;
  if (typeof label !== "string" || typeof url !== "string" || url.length > 2048) return;
  const name = label.trim();
  const href = safeUrl(url);
  if (!name || name.length > 40 || /[|\r\n]/.test(name) || name.toLowerCase() === "linkedin" || !href) return;
  const target = new URL(href);
  if (target.protocol !== "https:" || /(^|\.)linkedin\.com\.?$/.test(target.hostname)) return;
  return { label: name, url: href };
}

export function readSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).flatMap(item => customLink(item) ?? []);
}

export function parseSocialLinks(text: string): SocialLink[] | null {
  if (text.length > 17_000) return null;
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (lines.length > 8) return null;
  const links: SocialLink[] = [];
  for (const line of lines) {
    const divider = line.indexOf("|");
    const link = divider > 0 && customLink({label: line.slice(0, divider), url: line.slice(divider + 1).trim()});
    if (!link || links.some(existing => existing.url === link.url)) return null;
    links.push(link);
  }
  return links;
}
