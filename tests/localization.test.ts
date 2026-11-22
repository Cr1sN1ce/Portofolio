import { expect, it } from "vitest";
import { getTranslation, legacyProjects } from "@/content/data";
import { categoryLabels, categoryName, completeTranslation } from "@/lib/project-localization";
import translations from "@/content/legacy-translations.json";
import en from "@/i18n/messages/en.json";
import ro from "@/i18n/messages/ro.json";
import ru from "@/i18n/messages/ru.json";

it("chooses a single complete translation and allows incomplete drafts only in preview", () => {
  const original = legacyProjects[0].translations[0];
  const incomplete = {...original,locale:"ru",title:"Тест",description:" "};
  const project = {translations:[incomplete,original]};
  expect(completeTranslation(incomplete)).toBe(false);
  expect(getTranslation(project,"ru")).toMatchObject({locale:"ro",title:original.title,description:original.description});
  expect(getTranslation(project,"ru",true)).toMatchObject({locale:"ru",title:"Тест"});
  expect(getTranslation({translations:[]},"ru")).toBeUndefined();
});

it("provides all legacy EN/RU copy and every standard category key in all dictionaries", () => {
  expect(Object.keys(translations).sort()).toEqual(legacyProjects.map(project=>project.id).sort());
  for (const content of Object.values(translations)) {
    expect([...content.en,...content.ru].every(value=>value.trim())).toBe(true);
  }
  for (const dictionary of [en,ro,ru]) {
    expect(Object.values(categoryLabels).every(key=>Object.hasOwn(dictionary,key))).toBe(true);
  }
});


it("uses a CMS category translation before a standard label or stored name", () => {
  const translate = (key:string) => key;
  expect(categoryName({slug:"custom",name:"Custom",localized_names:{ru:"Пользовательская"}},"ru",translate)).toBe("Пользовательская");
  expect(categoryName({slug:"desktop",name:"Desktop"},"ru",translate)).toBe("categoryDesktop");
  expect(categoryName({slug:"toString",name:"Custom"},"en",translate)).toBe("Custom");
});
