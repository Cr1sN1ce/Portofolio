# Приёмка 2.1.0

Только тестовый Supabase. Инструкции настройки владельца, TOTP и резервного копирования: [acceptance.md](./acceptance.md).

1. Сверьте историю миграций стенда и выполните dry-run. Поверх 001–008 последовательно применяются 009 CV и downloads, 010 локализованные проекты, 011 EN/RU импорт. Проверьте миграции на изолированной БД до обновления production. Сохраните резервные копии базы и Storage.
2. Проверьте переменные из `.env.example`, укажите `SITE_URL` и корректный Storage endpoint до сборки с CSP. Для Node.js 22 используйте `npm ci`, затем `npm run build -- --webpack`. Запустите `npm run start` на хосте с HTTPS и разрешённым внутренним портом.
3. Используйте отдельного владельца и постороннюю учётную запись. Исполните SQL-тесты только на тестовой БД.

```sh
PGSERVICE=n1ce_staging psql -X -v ON_ERROR_STOP=1 -f supabase/tests/acceptance.sql
PGSERVICE=n1ce_staging psql -X -v ON_ERROR_STOP=1 -f supabase/tests/downloads-2.1.0.sql
npm run lint
npm run typecheck
npm test
npm audit
npx playwright install chromium
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e
```

4. Проверьте пароль, MFA AAL1/AAL2, отказ постороннему с AAL2, logout, восстановление и отсутствие доступа к черновикам через прямой REST. Проверьте CSP, no-store и CSRF правила на фактическом reverse proxy.
5. Загрузите тестовые PDF, DOCX и установщик, зарегистрируйте опубликованное CV, заморозьте превью черновика, замените объект, снимите с публикации, проверьте истечение signed URL. Проверьте несколько CV, версии, direct downloads, выбор ОС, размеры и SHA-256 с файлами владельца.
6. Снимите скриншоты и измерьте production build: desktop 1920×1080, 1440×900, 1280×720, планшет 768×1024, mobile 390×844 и 360×800. Проверьте язык и тему, фокус и клавиатуру, zoom 200%, контраст и экранный диктор. Проверяйте официальный sitemap, robots, legacy и HTTP 404.

| Блок | Статус локального аудита |
|---|---|
| Компиляция и модульные проверки | PASS, Webpack с TypeScript, ESLint, 45 тестов Vitest и git diff --check |
| Настоящая БД, Storage, MFA, интеграционные запросы | BLOCKED, DNS |
| Playwright и HTTP | BLOCKED, локальный порт и Chromium |
| npm audit | BLOCKED, DNS |
| Lighthouse, реальные метрики и WCAG AA | BLOCKED, браузер |
| Готовность к публикации | После исполнения пунктов приёмки |
