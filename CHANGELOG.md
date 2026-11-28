# Changelog

## 2026-11-28
- `ks/src/db/excelDb.js`, `ks/src/db/jsonDb.js`, `ks/server.js`, `ks/package.json`: Added missing Express entrypoint and `package.json`, repaired `node_modules` (`@fast-csv/format`), and replaced JSON file persistence with Excel workbook storage (`data/database.xlsx`) via `ExcelDatabase`.
- `ks/public/index.html`, `ks/public/css/styles.css`, `ks/public/js/app.js`, `ks/public/js/auth.js`, `ks/public/js/dashboard.js`, `ks/public/js/export.js`, `ks/public/js/purchases.js`, `ks/public/js/categories.js`, `ks/public/js/maintenance.js`: Redesigned all views into a NoteAlert-inspired Modern Light Theme (Slate-50/White surfaces, Blue-Indigo primary accents, rounded-2xl cards, light-mode Chart.js/badges, and Excel XLSX sidebar storage badge), plus accessibility and responsive improvements.
- `ks/src/db/seedData.js`: Updated `googleSheetConfig` to point to the `RK_constructions` Google Sheet (`1iXtStirG-O0Y-5bx7wW-uLo-r7KXNNGqlTO-0xSsPXg`).
- `ks/src/db/seedData.js`, `ks/src/db/excelDb.js`: Removed all sample/test purchases, maintenance, milestones, and extra sample sites; reset `data/database.xlsx` and `RK_constructions` Google Sheet to a clean production-ready state.
- `ks/src/config/config.js`, `ks/public/index.html`: Updated admin password to the new configured credential and removed hardcoded default password display from the login screen.
- `ks/vercel.json`, `ks/src/config/config.js`, `ks/src/utils/logger.js`, `ks/src/db/excelDb.js`, `ks/server.js`: Added Vercel serverless configuration and `/tmp` writable directory fallback so the app runs cleanly on Vercel without read-only filesystem errors.
- `ks/src/middleware/auth.js`: Added stateless JWT fallback on Vercel serverless (`config.IS_VERCEL`) so authenticated requests across different serverless instances do not falsely trigger `SESSION_REVOKED`.
- `ks/public/css/styles.css`: Fixed mobile (`<= 540px`) horizontal overflow on grid/chart/table cards and wrapped topbar actions so buttons never overlap on phone screens.
- `ks/public/css/styles.css`, `ks/public/index.html`: Fixed `.modal-dialog > form` flex scrolling so `.modal-footer` submit buttons (e.g. Save Purchase) stay pinned and accessible on all mobile/desktop screen sizes, and prevented `grid-column: span 2` overflow on mobile.
