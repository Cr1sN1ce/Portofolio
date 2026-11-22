export const pageFields = [
  { key: "title", label: "Заголовок", max: 200 },
  { key: "subtitle", label: "Акцентная строка", max: 200, page: "home" },
  { key: "body", label: "Текст", max: 20000, multiline: true },
  { key: "seoTitle", label: "SEO-заголовок", max: 100 },
  { key: "seoDescription", label: "SEO-описание", max: 200, multiline: true },
  { key: "education", label: "Заголовок раздела образования", max: 100, page: "about" },
  { key: "college", label: "Колледж", max: 200, page: "about" },
  { key: "collegeYears", label: "Годы обучения в колледже", max: 40, page: "about" },
  { key: "collegeDescription", label: "Описание обучения в колледже", max: 2000, page: "about", multiline: true },
] as const;
