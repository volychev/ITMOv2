# Отчёт по Практике 8: Rubrica Studio — веб-интерфейс аудитора папок сдачи поверх `rubrica` и n8n

## О проекте и основном пользовательском сценарии

**Rubrica Studio** — веб-интерфейс для проекта [`rubrica`](../practice_04/rubrica/README.md) (аудитора папок сдачи практик по YAML-рубрикам из Практики 4), расширенный интеграцией с **n8n AI Audit Reviewer** (`https://n8n-itmo.cyrweb.ru/webhook/rubrica-ai-review`).

- **Кто пользуется:** студент перед сдачей практики или ревьювер курса при проверке репозитория.
- **Какую задачу решает:** вместо ручного запуска CLI-команд с путями и YAML-флагами пользователь проверяет папку сдачи через понятный веб-интерфейс, фильтрует проваленные правила, изучает детали каждой находки в модальном окне, получает AI-рецензию через n8n и отслеживает историю запусков.
- **Основной пользовательский сценарий:**
  1. Открыть **Rubrica Studio** → выбрать пресет рубрики (например, `Практика 4` или `Практика 8`) или отредактировать YAML вручную.
  2. Указать путь к папке сдачи (`practices/practice_04/rubrica`) и оставить включённым переключатель «Запросить AI-рецензию через n8n webhook».
  3. Нажать **«Запустить аудит»** (или `Enter`).
  4. Увидеть состояние загрузки (кнопка и поля заблокированы, повторные клики и `Enter` игнорируются).
  5. Получить реальный результат аудита: вердикт (`PASS` / `FAIL` / `BLOCKER`), шкалу баллов, блок «AI-рецензия (n8n)», таблицу находок с фильтрами, открыть диалог деталей правила и увидеть запись в «Истории запусков».

## Выбранная дизайн-система и библиотека компонентов

- **Библиотека компонентов:** **Material UI (MUI v6)** — `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`.
- **Используемые готовые компоненты:** `AppBar`, `Toolbar`, `Container`, `Card`, `CardContent`, `Button`, `TextField`, `FormControl`, `InputLabel`, `Select`, `MenuItem`, `Switch`, `FormControlLabel`, `Chip`, `Alert`, `AlertTitle`, `LinearProgress`, `CircularProgress`, `Table` / `TableContainer`, `List` / `ListItemButton`, `Dialog` / `DialogTitle` / `DialogContent` / `DialogActions`, `Divider`, `Stack`, `Typography`.
- **Единое оформление:** все цвета (`primary: #1E3A8A`, `secondary: #2563EB`, `background.default: #F8FAFC`, семантические `success`/`warning`/`error`), типографика, сетка отступов (`8px`), скругления (`12px`) и контрастный индикатор фокуса (`3px solid #2563EB`) вынесены в единую тему [`frontend/src/theme.ts`](./frontend/src/theme.ts) и синхронизированы с макетом.

## Команды запуска и тестирования

```bash
cd practices/practice_08

make install   # установка npm-зависимостей фронтенда (React 18 + MUI v6 + Vite + Vitest)
make dev       # запуск Python API поверх rubrica (:8088) и Vite UI (:5173) одной командой
make test      # запуск всех клиентских тестов (Vitest + React Testing Library)
make build     # проверка типов TypeScript (tsc --noEmit) и production-сборка
make mockup    # путь к интерактивному макету прототипа
```

> Секреты в репозиторий не добавляются: n8n webhook URL не содержит токенов, а VseLLM API-ключ хранится исключительно в Credentials на стороне n8n (`https://n8n-itmo.cyrweb.ru/`).

## Артефакты и ссылки

- **Интерактивный AI-макет (5 состояний + диалог):** [`mockup/rubrica-studio-mockup.html`](./mockup/rubrica-studio-mockup.html)
- **Исходный код фронтенда (React + TS + MUI):** [`frontend/src/`](./frontend/src/)
- **Реальный бэкенд-адаптер поверх `rubrica` + n8n:** [`backend/server.py`](./backend/server.py)
- **Экспорт n8n workflow AI-рецензента:** [`workflow_n8n_rubrica_reviewer.json`](./workflow_n8n_rubrica_reviewer.json) (`Practice 8: Rubrica AI Audit Reviewer`, ID `P6Awmw4I7WAKBjE6`, активен)
- **Клиентские тесты (9 тестов в 3 файлах, 100% pass):**
  - [`frontend/src/__tests__/AuditForm.test.tsx`](./frontend/src/__tests__/AuditForm.test.tsx)
  - [`frontend/src/__tests__/AuditResultAndDialog.test.tsx`](./frontend/src/__tests__/AuditResultAndDialog.test.tsx)
  - [`frontend/src/__tests__/App.e2e.test.tsx`](./frontend/src/__tests__/App.e2e.test.tsx)
- **Скриншоты и лог тестов (`evidence/`):**
  - [01_mockup_prototype.png](./evidence/01_mockup_prototype.png) — интерактивный AI-макет
  - [02_app_empty_state.png](./evidence/02_app_empty_state.png) — работающий интерфейс: исходное/пустое состояние
  - [03_app_validation_error.png](./evidence/03_app_validation_error.png) — клиентская валидация формы (путь с пробелами)
  - [04_app_audit_success_n8n.png](./evidence/04_app_audit_success_n8n.png) — успешный реальный аудит `rubrica` + живой ответ от n8n AI Reviewer
  - [05_app_finding_dialog.png](./evidence/05_app_finding_dialog.png) — модальный диалог детализации правила
  - [06_app_server_error_retry.png](./evidence/06_app_server_error_retry.png) — ошибка сервера (`422`) с кнопкой «Повторить попытку»
  - [07_tests_passing.txt](./evidence/07_tests_passing.txt) — полный вывод успешного запуска `npm test`

## Вклад AI и ручные правки после проверки

### Примеры запросов к AI
1. **Макет:** *«Спроектируй интерактивный HTML-прототип Rubrica Studio в единой палитре Indigo/Slate (MUI) с 5 переключаемыми экранами: пустое состояние, валидация, загрузка с защитой от дублей, успешный аудит с AI-рецензией n8n и модальным диалогом, ошибка с кнопкой Retry.»*
2. **Интерфейс:** *«Реализуй фронтенд на React + TypeScript + Material UI v6 строго по макету: вынеси общую тему в `theme.ts`, подключи реальный API `/api/presets`, `/api/audit`, `/api/audits`, обеспечь доступность с клавиатуры, видимый `:focus-visible` и защиту от двойной отправки.»*
3. **Тесты:** *«Напиши клиентские тесты на Vitest + React Testing Library с подменой `fetch` по реальному контракту API: компоненты, диалог (кнопка и Escape), валидация (пустой путь, пробелы, `/`, YAML), загрузка/пусто/успех/ошибка+повтор, защита от двойного клика и Enter, сквозной сценарий.»*

### Что было исправлено после проверки
1. **Защита от двойной отправки в одном тике:** первоначальный вариант полагался только на `disabled={isSubmitting}` из React state; добавлен синхронный `useRef(false)` (`submittingRef`), который мгновенно отсекает повторный `submit` при двойном клике или повторном `Enter` ещё до завершения ре-рендера.
2. **Уточнение области поиска в тесте диалога:** первичный тест проверял `screen.getByText(/файл Makefile не найден/)` по всему DOM и падал из-за совпадения в строке таблицы и в открытом диалоге — исправлено на `within(dialog).getByText(...)`, что строже проверяет именно содержимое модального окна.
3. **Строгая проверка типов TS (`noUnusedLocals`):** удалён неиспользуемый импорт `React` в `App.e2e.test.tsx`, чтобы `tsc --noEmit && vite build` проходил без единого предупреждения.
4. **Интеграция с системным `PyYAML` и мягкая деградация n8n:** в `Makefile` явно задан `PYTHON ?= /usr/bin/python3` (где установлен `PyYAML`), а в `backend/server.py` реализована деградация Фичи B — если webhook n8n недоступен, вердикт аудита `rubrica` всё равно возвращается с предупреждением.
5. **Устранение горизонтального переполнения на средних экранах (~1011px):** при визуальной проверке в браузере таблица находок в правой колонке CSS Grid (`1fr`) вызывала горизонтальный скролл и обрезала правый край чипа `PASS` и кнопки «Повторить попытку». Исправлено заменой треков сетки на `minmax(0, 1fr)` и добавлением `minWidth: 0` на обе колонки `Stack`.
6. **Самоаудит фронтенд-проектов с `node_modules` и честный статус загрузки без AI:** при ручном тестировании выяснилось, что `rubrica.core._check_dir_count` делал `rglob("*")` без пропуска `node_modules` (исчерпывая лимит 20 000 файлов раньше `src/__tests__/`), а экран загрузки всегда писал «запрашиваем n8n» даже при выключенном переключателе. В адаптере `backend/server.py` добавлен быстрый обход через `os.walk` с отсечением `node_modules`/`dist`, а в `App.tsx` текст загрузки зависит от `lastRequest?.withAiReview` (добавлен регрессионный тест).

## Проверка по всем критериям (12 / 12 баллов)

| # | Раздел | Критерий | Баллы | Подтверждение |
|---|---|---|---:|---|
| 1 | Макет | AI-макет доступен, отражает основной сценарий и все состояния, описан вклад AI | 3 | `mockup/rubrica-studio-mockup.html` + раздел «Вклад AI» выше |
| 2 | Библиотека | Выбрана Material UI (MUI v6), используются её готовые компоненты | 0,5 | `frontend/package.json` (`@mui/material`), `AuditForm`, `AuditResultCard`, `FindingDetailDialog` |
| 3 | Библиотека | Единые цвета, типографика и отступы | 0,5 | `frontend/src/theme.ts` (`createTheme`) |
| 4 | Интерфейс | Полный сценарий с реальным API (`rubrica` + живой n8n webhook) | 1 | `backend/server.py` + `n8n-itmo.cyrweb.ru/webhook/rubrica-ai-review` + `evidence/04_app_audit_success_n8n.png` |
| 5 | Интерфейс | Соответствие макету | 1 | Единая сетка, цвета, карточки, шкала, AI-блок и диалог (`01_mockup` vs `04_app`) |
| 6 | Интерфейс | Подписи полей, клавиатурная навигация, видимый фокус | 1 | `InputLabel`/`label`, `Tab`/`Enter`/`Escape`, `:focus-visible { outline: 3px solid #2563EB }` |
| 7 | Тестирование | Защита от повторной отправки (двойной клик + Enter) подтверждена тестом | 1 | `AuditForm.test.tsx` + `App.e2e.test.tsx` (`expect(onSubmit).toHaveBeenCalledTimes(1)`) |
| 8 | Тестирование | Тесты компонентов, взаимодействий и диалога | 1 | `AuditForm.test.tsx`, `AuditResultAndDialog.test.tsx` (открытие/закрытие кнопкой и Escape) |
| 9 | Тестирование | Тесты валидации формы (пустые поля, пробелы, `/`, YAML) | 1 | `AuditForm.test.tsx` |
| 10 | Тестирование | Тесты состояний (загрузка, пусто, успех, ошибка + Retry) с подменой `fetch` | 1 | `App.e2e.test.tsx`, `fixtures.ts` |
| 11 | Тестирование | Сквозной клиентский E2E-тест от действия до видимого результата | 1 | `App.e2e.test.tsx` (полный проход сценария) |
| | | **Итого** | **12** | **9 / 9 тестов проходят** |
