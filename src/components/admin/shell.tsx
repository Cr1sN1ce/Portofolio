"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Toaster, toast } from "sonner";
import {
  Bell,
  PanelLeft,
  Command,
  ChevronRight,
  Search,
  Sun,
  Moon,
  Monitor,
  LogOut,
  LayoutDashboard,
  Layers,
  Files,
  Images,
  FileText,
  Settings2,
  ShieldCheck,
  HardDrive,
  Languages,
  History,
  Box,
  ArrowUpRight,
  Check,
  ChartColumn,
  Send,
  GitFork,
  Newspaper,
} from "lucide-react";
import { StudioLogout } from "./studio-logout";
import { lookup } from "@/app/admin/lookup";
const nav = [
  ["", LayoutDashboard, "workspace"],
  ["projects", Layers],
  ["media", Images],
  ["pages", Files],
  ["links", ArrowUpRight],
  ["releases", Box, "distribution"],
  ["storage", HardDrive],
  ["github", GitFork],
  ["telegram", Send],
  ["updates", Newspaper],
  ["analytics", ChartColumn, "management"],
  ["localization", Languages],
  ["cv", FileText],
  ["activity", History],
  ["notifications", Bell, "system"],
  ["settings", Settings2],
  ["security", ShieldCheck],
] as const;
type Pref = { theme: string; density: string; collapsed: boolean; view: string; days: string };
export function Shell({
  children,
  env,
  pref,
  locale,
  unread,
}: {
  children: React.ReactNode;
  env: string;
  pref: Pref;
  locale: string;
  unread: number;
}) {
  const tr = useTranslations("forms"),
    t = useTranslations("studio"),
    router = useRouter(),
    path = usePathname();
  const [prefs, set] = useState(pref),
    [query, search] = useState(""),
    [results, show] = useState<{ name: string; href: string }[]>([]);
  const palette = useRef<HTMLDialogElement>(null),
    drawer = useRef<HTMLDialogElement>(null);
  const section = path.split("/")[2] || "";
  function open() {
    drawer.current?.close();
    search("");
    show([]);
    palette.current?.showModal();
  }
  function update(next: Partial<Pref>) {
    const p = { ...prefs, ...next };
    set(p);
    document.documentElement.dataset.mode = p.theme;
    document.documentElement.dataset.density = p.density;
    document.cookie =
      "studioUi=" +
      [p.theme, p.density, Number(p.collapsed), locale, p.view, p.days].join(".") +
      "; Path=/; SameSite=Strict; Max-Age=31536000";
  }
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("saved") === "1") {
      toast.success(t("saved"));
      try {
        const key = sessionStorage.getItem("studio-commit");
        if (key?.startsWith("n1ce-draft:") && path.includes("/projects/")) sessionStorage.removeItem(key);
        sessionStorage.removeItem("studio-commit");
      } catch {}
    }
  }, [path, t]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (query.trim().length >= 2)
        lookup(query)
          .then((rows) => {
            if (active) show(rows);
          })
          .catch(() => {
            if (active) toast.error(t("failed"));
          });
    }, 300);
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [query, t]);
  const menu = (
    <nav>
      {nav.map(([key, Icon, group]) => (
        <div key={key}>
          {group && <small>{t(group)}</small>}
          <Link
            href={"/studio" + (key ? "/" + key : "")}
            title={t(key || "home")}
            aria-current={key === section ? "page" : undefined}
            onClick={() => drawer.current?.close()}
          >
            <Icon />
            <span>{t(key || "home")}</span>
          </Link>
        </div>
      ))}
    </nav>
  );
  const actions = [
    ...nav.map(([key]) => ({ name: t(key || "home"), href: "/studio" + (key ? "/" + key : "") })),
    { name: tr("m6"), href: "/studio/releases" },
    { name: t("new"), href: "/studio/projects/new" },
    { name: t("upload"), href: "/studio/media#upload" },
    { name: t("installer"), href: "/studio/releases?upload=1#upload" },
  ];
  const commands = ["light", "dark", "auto", "out"].filter((key) =>
    t(key).toLowerCase().includes(query.toLowerCase()),
  );
  const matches = actions.filter((a) => a.name.toLowerCase().includes(query.toLowerCase())).concat(results);
  return (
    <div className={"workspace" + (prefs.collapsed ? " mini" : "")}>
      <header className="studioHead">
        <button
          aria-label={t("menu")}
          onClick={() =>
            matchMedia("(max-width: 840px)").matches
              ? drawer.current?.showModal()
              : update({ collapsed: !prefs.collapsed })
          }
        >
          <PanelLeft />
        </button>
        <Link className="brand" href="/studio">
          N1ce<span>.</span>
        </Link>
        <ChevronRight />
        <b>{t(section || "home")}</b>
        <code>{env}</code>
        <button className="find" aria-label={t("find")} onClick={open}>
          <Search />
          <span>{t("find")}</span>
          <kbd>
            <Command /> K
          </kbd>
        </button>
        <Link href="/studio/notifications" aria-label={t("notifications") + " " + unread}>
          <Bell />
          {unread > 0 && <sup>{unread}</sup>}
        </Link>
        <details className="profile">
          <summary aria-label={t("prefs")}>N1</summary>
          <div>
            <strong>{t("owner")}</strong>
            {(
              [
                ["light", Sun],
                ["dark", Moon],
                ["auto", Monitor],
              ] as const
            ).map(([key, I]) => (
              <button key={key} onClick={() => update({ theme: key })}>
                <I />
                {t(key)}
                {prefs.theme === key && <Check />}
              </button>
            ))}
            <button onClick={() => update({ density: prefs.density === "dense" ? "normal" : "dense" })}>
              <PanelLeft />
              {t(prefs.density === "dense" ? "normal" : "dense")}
            </button>
            <select
              aria-label={t("language")}
              value={locale}
              onChange={(e) => {
                document.cookie =
                  "studioUi=" +
                  [
                    prefs.theme,
                    prefs.density,
                    Number(prefs.collapsed),
                    e.target.value,
                    prefs.view,
                    prefs.days,
                  ].join(".") +
                  "; Path=/; SameSite=Strict; Max-Age=31536000";
                router.refresh();
              }}
            >
              <option value="ru">Русский</option>
              <option value="ro">Română</option>
              <option value="en">English</option>
            </select>
            <label>
              {t("projects")}
              <select
                value={prefs.view}
                onChange={(e) => {
                  update({ view: e.target.value });
                  router.refresh();
                }}
              >
                <option value="list">{tr("list")}</option>
                <option value="grid">{tr("grid")}</option>
              </select>
            </label>
            <label>
              {t("analytics")}
              <select
                value={prefs.days}
                onChange={(e) => {
                  update({ days: e.target.value });
                  router.refresh();
                }}
              >
                {["7", "30", "90"].map((d) => (
                  <option key={d} value={d}>
                    {d} {tr("m53")}
                  </option>
                ))}
                <option value="all">{tr("allDays")}</option>
              </select>
            </label>
            <Link href="/">
              <ArrowUpRight />
              {t("visit")}
            </Link>
            <StudioLogout>
              <button>
                <LogOut />
                {t("out")}
              </button>
            </StudioLogout>
          </div>
        </details>
      </header>
      <aside>{menu}</aside>
      <dialog className="drawer" ref={drawer}>
        <button onClick={() => drawer.current?.close()}>{t("close")}</button>
        {menu}
      </dialog>
      <dialog
        className="palette"
        ref={palette}
        aria-label={t("find")}
        onKeyDown={(e) => {
          const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input,a,button"));
          const index = els.indexOf(document.activeElement as HTMLElement);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            els[(index + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length].focus();
          }
          if (e.key === "Enter" && index === 0) {
            e.preventDefault();
            els[1]?.click();
          }
        }}
      >
        <input
          placeholder={t("find")}
          aria-label={t("find")}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            show([]);
          }}
        />
        {matches.map((a) => (
          <Link key={a.name + ":" + a.href} href={a.href} onClick={() => palette.current?.close()}>
            {a.name}
            <ChevronRight />
          </Link>
        ))}
        {commands.map((key) =>
          key === "out" ? (
            <StudioLogout key={key}>
              <button
                type="submit"
                onClick={(e) => {
                  if (!window.confirm(t("out") + "?")) e.preventDefault();
                }}
              >
                <LogOut />
                {t("out")}
              </button>
            </StudioLogout>
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => {
                update({ theme: key });
                palette.current?.close();
              }}
            >
              {t(key)}
            </button>
          ),
        )}
        {!matches.length && !commands.length && <p>{t("empty")}</p>}
        <button onClick={() => palette.current?.close()}>{t("close")}</button>
      </dialog>
      <main>{children}</main>
      <Toaster richColors />
    </div>
  );
}
