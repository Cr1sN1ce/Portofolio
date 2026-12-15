import { cookies } from "next/headers";
export async function preferences() {
  const [mode, density, collapsed, language, view, days] = ((await cookies()).get("studioUi")?.value || "").split(
    ".",
  );
  const locale: "ru" | "en" | "ro" = language === "en" || language === "ro" ? language : "ru";
  return {
    locale,
    view: view === "grid" ? "grid" : "list",
    days: ["7", "30", "90", "all"].includes(days) ? days : "30",
    theme: mode === "dark" || mode === "light" ? mode : "auto",
    density: density === "dense" ? "dense" : "normal",
    collapsed: collapsed === "1",
  };
}
