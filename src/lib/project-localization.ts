export const categoryLabels: Record<string, string> = {
  web:"categoryWeb", desktop:"categoryDesktop", design:"categoryDesign", mobile:"categoryMobile",
  "developer-tools":"categoryTools", experiments:"categoryExperiments",
};

export function completeTranslation(value: {title:string; summary:string; description:string}) {
  return Boolean(value.title.trim() && value.summary.trim() && value.description.trim());
}

export function categoryName(category: {slug:string;name:string;localized_names?:Record<string,string>}, locale:string, translate:(key:string)=>string) {
  const value = category.localized_names?.[locale];
  if (typeof value === "string" && value.trim()) return value;
  const label = Object.hasOwn(categoryLabels,category.slug) ? categoryLabels[category.slug] : undefined;
  return label ? translate(label) : category.name;
}
