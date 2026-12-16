const text = {
  en:{features:"Key features",addFeature:"Add feature",addGuide:"Add platform guide",addMilestone:"Add milestone",
    title:"Title",description:"Description",icon:"Icon",link:"HTTPS link",visible:"Visible",up:"Move up",down:"Move down",remove:"Remove",
    platform:"Platform",guide:"Instructions",target:"Target version",status:"Status",sectionOrder:"Project tab order",releases:"Releases",
    orderHelp:"Overview is always first. Only tabs with public content are shown.",extensionStores:"Official extension stores",
    storeHelp:"Leave a field empty to hide that store. Paste the extension’s listing URL.", learnMore:"Learn more",
    icons:{sparkles:"Sparkles",shield:"Shield",code:"Code",zap:"Lightning",layers:"Layers",globe:"Globe"},
    platforms:{windows:"Windows",linux:"Linux",macos:"macOS",android:"Android",cross:"Cross-platform",other:"Other"},
    statuses:{planned:"Planned","in-progress":"In progress",done:"Done"},versionPrefix:"Target"},
  ro:{features:"Funcții principale",addFeature:"Adaugă funcție",addGuide:"Adaugă ghid pentru platformă",addMilestone:"Adaugă etapă",
    title:"Titlu",description:"Descriere",icon:"Pictogramă",link:"Link HTTPS",visible:"Vizibil",up:"Mută în sus",down:"Mută în jos",remove:"Elimină",
    platform:"Platformă",guide:"Instrucțiuni",target:"Versiune țintă",status:"Stare",sectionOrder:"Ordinea filelor proiectului",releases:"Versiuni",
    orderHelp:"Prezentarea rămâne prima. Sunt afișate doar filele cu conținut public.",extensionStores:"Magazine oficiale de extensii",
    storeHelp:"Lasă câmpul gol pentru a ascunde magazinul. Folosește linkul paginii extensiei.",learnMore:"Află mai multe",
    icons:{sparkles:"Scântei",shield:"Scut",code:"Cod",zap:"Fulger",layers:"Straturi",globe:"Glob"},
    platforms:{windows:"Windows",linux:"Linux",macos:"macOS",android:"Android",cross:"Multiplatformă",other:"Altele"},
    statuses:{planned:"Planificat","in-progress":"În lucru",done:"Finalizat"},versionPrefix:"Versiune țintă"},
  ru:{features:"Ключевые возможности",addFeature:"Добавить возможность",addGuide:"Добавить инструкцию для платформы",addMilestone:"Добавить этап",
    title:"Название",description:"Описание",icon:"Иконка",link:"Ссылка HTTPS",visible:"Показывать",up:"Поднять",down:"Опустить",remove:"Удалить",
    platform:"Платформа",guide:"Инструкция",target:"Целевая версия",status:"Статус",sectionOrder:"Порядок вкладок проекта",releases:"Релизы",
    orderHelp:"Обзор всегда первый. Видны только вкладки с опубликованным содержимым.",extensionStores:"Официальные магазины расширений",
    storeHelp:"Оставьте поле пустым, чтобы скрыть магазин. Вставьте ссылку на страницу расширения.",learnMore:"Подробнее",
    icons:{sparkles:"Искры",shield:"Щит",code:"Код",zap:"Молния",layers:"Слои",globe:"Глобус"},
    platforms:{windows:"Windows",linux:"Linux",macos:"macOS",android:"Android",cross:"Кроссплатформенная",other:"Другая"},
    statuses:{planned:"Запланировано","in-progress":"В работе",done:"Завершено"},versionPrefix:"Целевая версия"},
} as const;

export function projectContentCopy(locale:string) {
  return locale==="ru" || locale==="ro" ? text[locale] : text.en;
}
