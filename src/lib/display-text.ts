export function normalizeDisplayText(text: string) {
  return text.replaceAll("Есану", "Ешнану").replace(/[\u2013\u2014]/g, "-");
}
