import { expect, it } from "vitest";
import { createTranslator } from "next-intl";
import ru from "@/app/admin/locales/ru.json";
import en from "@/app/admin/locales/en.json";
import ro from "@/app/admin/locales/ro.json";

for (const [locale, messages] of Object.entries({ ru, en, ro })) {
  it(`renders the complete Studio form catalog in ${locale}`, () => {
    const t = createTranslator({ locale, messages, onError: (error) => { throw error } });
    expect(Object.keys(messages).sort()).toEqual(Object.keys(ru).sort());
    for (const key of Object.keys(ru) as (keyof typeof ru)[]) {
      const label = t(key, { count: 3, size: 200, seconds: 12 });
      expect(label.trim()).not.toBe("");
      if (locale !== "ru") expect(label).not.toMatch(/[А-Яа-яЁё]/u);
    }
    expect(t("selectFile", { size: 200 })).toContain("200");
    expect(t("remaining", { seconds: 12 })).toContain("12");
  });
}
