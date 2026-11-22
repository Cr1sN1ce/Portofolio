import { CvDownloads } from "@/components/site/cv-downloads";
import { getLocale, getTranslations } from "next-intl/server";
import { Mail, MapPin, Phone } from "lucide-react";
import { readPageText, readSettings } from "@/content/database";
import { supabaseConfig } from "@/lib/supabase/config";
import { SocialLinks } from "@/components/site/social-links";
import { ContactForm } from "@/components/site/contact-form";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata=({params}:PageProps<"/[locale]/contact">)=>pageMetadata(params,"contact","/contact","cta","contactIntro");

export default async function Contact() {
  const [t,locale,settings]=await Promise.all([getTranslations(),getLocale(),readSettings()]);
  const content=await readPageText("contact",locale);
  return <section className="container section">
    <h1 className="page-title">{content.title || t("cta")}</h1><p className="lede prose-text">{content.body || t("contactIntro")}</p>
    <div className="contact-grid">
      <div>
        <ul className="contact-list">
          {/^[^\s@?&#]+@[^\s@?&#]+$/.test(settings.email) && <li><Mail aria-hidden /><a href={`mailto:${settings.email}`}>{settings.email}</a></li>}
          {/^[+\d][\d\s()-]*$/.test(settings.phone) && <li><Phone aria-hidden /><a href={`tel:${settings.phone.replace(/[^+\d]/g,"")}`}>{settings.phone}</a></li>}
          <li><MapPin aria-hidden />{t("location")}</li>
        </ul>
        <SocialLinks settings={settings} surface="contact" /><CvDownloads />
      </div>
      {process.env.PORTFOLIO_MODE !== "demo" && supabaseConfig() && <ContactForm />}
    </div>
  </section>;
}
