import { cookies } from "next/headers";
export async function preferences() {
  const [mode, density, collapsed, language] = ((await cookies()).get("studioUi")?.value || "").split(".");
  const locale: "ru" | "en" | "ro" = language === "en" || language === "ro" ? language : "ru";
  return {
    locale,
    theme: mode === "dark" || mode === "light" ? mode : "auto",
    density: density === "dense" ? "dense" : "normal",
    collapsed: collapsed === "1",
  };
}
