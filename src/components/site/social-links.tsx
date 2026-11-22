import { linkedinProfileUrl, type SocialLink } from "@/lib/social-links";
import { safeUrl } from "@/lib/urls";

type Settings = {
  github: string;
  linkedin: string;
  telegram: string;
  instagram: string;
  socialLinks: SocialLink[];
};

export function SocialLinks({settings, surface}: {settings: Settings; surface: "home" | "contact" | "footer"}) {
  const linkedin = linkedinProfileUrl(settings.linkedin);
  const links = [
    { label: "GitHub", url: safeUrl(settings.github) },
    { label: "LinkedIn", url: linkedin, linkedin: true },
    ...(surface === "home" ? [] : [{ label: "Telegram", url: safeUrl(settings.telegram) }]),
    ...(surface === "contact" ? [{ label: "Instagram", url: safeUrl(settings.instagram) }] : []),
    ...(surface === "home" ? [] : settings.socialLinks),
  ].filter(link => link.url);

  if (!links.length) return null;

  return <div className={surface === "contact" ? "actions" : surface === "home" ? "footer-links hero-social-links" : "footer-links"}>
    {links.map((link, index) => <a
      key={`${link.label}-${index}`}
      className={`social-link${surface === "contact" ? " site-button secondary" : ""}`}
      href={link.url}
      target={"linkedin" in link ? "_blank" : undefined}
      rel={"linkedin" in link ? "noopener noreferrer" : undefined}
    >
      {"linkedin" in link && <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.6 0H2.4A2.4 2.4 0 0 0 0 2.4v19.2A2.4 2.4 0 0 0 2.4 24h19.2a2.4 2.4 0 0 0 2.4-2.4V2.4A2.4 2.4 0 0 0 21.6 0ZM7.12 20.45H3.56V9h3.56v11.45ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12Zm15.1 13.02h-3.55v-5.57c0-1.33-.03-3.04-1.86-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.57h.05a3.74 3.74 0 0 1 3.36-1.85c3.6 0 4.28 2.37 4.28 5.45v6.28Z"/>
      </svg>}
      {link.label}
    </a>)}
  </div>;
}
