"use client";

import { Moon, Sun, Languages } from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { routing, usePathname, useRouter } from "@/i18n/routing";

export function Themes({children}: {children: React.ReactNode}) {
  return <ThemeProvider attribute="class" defaultTheme="light">{children}</ThemeProvider>;
}

export function ThemeToggle() {
  const {resolvedTheme, setTheme} = useTheme();
  const t = useTranslations();
  return <button className="icon-button" type="button" aria-label={t("theme")} onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
    <Moon className="theme-light" size={18} /><Sun className="theme-dark" size={18} />
  </button>;
}

export function LocaleSelect() {
  const locale = useLocale();
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const query = useSearchParams().toString();
  return <label className="locale-select">
    <Languages size={17} aria-hidden />
    <select aria-label={t("language")} value={locale} onChange={event => {
      const next = routing.locales.find(value => value === event.target.value);
      if (next) router.replace(query ? `${pathname}?${query}` : pathname, {locale: next});
    }}>
      <option value="ro" lang="ro">RO</option><option value="en" lang="en">EN</option><option value="ru" lang="ru">RU</option>
    </select>
  </label>;
}
