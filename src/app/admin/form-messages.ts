import "server-only";
import { createTranslator } from "next-intl";
import { preferences } from "./preferences";
import ru from "./locales/ru.json";
import ro from "./locales/ro.json";
import en from "./locales/en.json";
export const studioForms = { ru, en, ro };
export async function getFormText() {
  const { locale } = await preferences();
  return createTranslator({ locale, messages: studioForms[locale] });
}
