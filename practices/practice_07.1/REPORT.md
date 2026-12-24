# Отчёт по Практике 7.1: AI-ассистент для код-ревью в n8n

## Артефакты и ссылки

- **Экспорт workflow (JSON):** [`workflow_code_review_assistant.json`](./workflow_code_review_assistant.json)
- **Makefile для демонстрации:** [`Makefile`](./Makefile)
- **Тестовый PR (с комментариями обеих моделей и inline-ревью по блокам):** https://github.com/volychev/ITMOv2/pull/7
- **Workflow в n8n:** `https://n8n-itmo.cyrweb.ru/workflow/0F9YvP0pdJsLCQ3e` (`Practice 7.1: AI Code Review Assistant`)
- **Data Table в n8n:** `reviewed_prs` (`8p90gv86FGvba88h`)

## Архитектура сценария

```text
GitHub PR & Comment Trigger (events: pull_request, issue_comment)
  → Parse Event & Route (фильтрация: только PR opened, /make_ai_review, /make_other_ai_review)
  → Should Process? (If)
  → Check PR in Data Table (reviewed_prs, lookup по pr_id)
  → Evaluate Deduplication (Code)
  → Is Already Reviewed? (If)
      ├─ [true]  → Skip Duplicate Review (повторный /make_ai_review не запускает ревью)
      └─ [false] → Get PR Metadata (head.sha)
                     → Get PR Diff (Accept: application/vnd.github.v3.diff)
                     → Parse Diff into Hunks (разбиение diff на отдельные блоки кода с номерами строк)
                     → Select AI Model (Switch)
                         ├─ primary   → Code Review Agent (Primary: openai/gpt-4.1-mini)
                         └─ secondary → Code Review Agent (Secondary: anthropic/claude-sonnet-4.6)
                     → Aggregate Inline Review Comments (сборка GitHub PR Review с массивом comments[])
                     → Publish Inline PR Review (POST /pulls/{pr}/reviews)
                     → Add ReviewedByAI Label (POST /issues/{pr}/labels)
                     → Save PR to Data Table (upsert pr_id в reviewed_prs)
```

## Подтверждение выполнения критериев (12 / 12 баллов)

| # | Критерий | Баллы | Реальное подтверждение |
|---|---|---:|---|
| 1 | Команда `/make_other_ai_review` запускает ревью второй моделью (`anthropic/claude-sonnet-4.6`), результат опубликован в тестовом PR | 2 | PR [#7](https://github.com/volychev/ITMOv2/pull/7), Execution `#12572` (`success`), вторая модель оставила inline-ревью рядом с первой (`openai/gpt-4.1-mini`, Execution `#12568`) |
| 2 | Data Table `reviewed_prs` создана, `pr_id` сохраняется в неё после ревью | 2 | Таблица `reviewed_prs` содержит запись `pr_id: "7"`, `repo: "volychev/ITMOv2"`, `model: "anthropic/claude-sonnet-4.6"`, `command: "/make_other_ai_review"` |
| 3 | Повторный `/make_ai_review` к уже проверенному PR не запускает ревью | 3 | Execution `#12586` (`success`): `Check PR in Data Table` нашёл `pr_id = "7"`, ветка ушла в `Skip Duplicate Review`, LLM и GitHub API не вызывались |
| 4 | ★ Точечные комментарии публикуются к каждому блоку изменённого кода (hunks) | 5 | PR [#7 Files changed](https://github.com/volychev/ITMOv2/pull/7/files): отдельные inline-комментарии привязаны к `practices/practice_07.1/demo_service.py:16` и `practices/practice_07.1/demo_utils.py:12` |

## Скриншоты-доказательства

- [Execution #12572 — `/make_other_ai_review` (вторая модель `anthropic/claude-sonnet-4.6`)](./evidence/01_exec_other_model.png)
- [Execution #12586 — повторный `/make_ai_review` (ветка `Skip Duplicate Review`)](./evidence/02_exec_duplicate_skipped.png)
- [Data Table `reviewed_prs` — сохранённый `pr_id = 7`](./evidence/03_datatable_reviewed_prs.png)
- [GitHub PR #7 — точечные inline-комментарии двух моделей на блоке кода](./evidence/04_github_pr7_inline_comments.png)

## Ответы на вопросы для защиты ревьюверу

1. **Как устроен выбор модели для `/make_other_ai_review` и чем отличаются результаты двух моделей?**
   - Нода `Parse Event & Route` разбирает событие `issue_comment` (`action === "created"`, `issue.pull_request` присутствует) и проверяет префикс текста комментария:
     - `/make_ai_review` (и `pull_request.opened`) → `model_slot = "primary"` (`openai/gpt-4.1-mini`), `check_dedup = true`.
     - `/make_other_ai_review` → `model_slot = "secondary"` (`anthropic/claude-sonnet-4.6`), `check_dedup = false` (разрешает прогон второй моделью на уже проверенном PR, но при этом также сохраняет `pr_id` в `reviewed_prs`).
   - Нода `Select AI Model` (`Switch`) направляет поток в `Code Review Agent (Primary)` или `Code Review Agent (Secondary)` с разными нодами `OpenAI Chat Model` через VseLLM (`https://litellm.data-light.ru/v1`).
   - В PR #7 видно отличие моделей: `openai/gpt-4.1-mini` даёт более лаконичный список проблем с короткими сниппетами, а `anthropic/claude-sonnet-4.6` подробнее разбирает контекст уязвимостей (SQL-инъекция, деление на ноль, MD5, `eval()`) и предлагает более развёрнутые безопасные альтернативы (`ast.literal_eval`, `bcrypt`/`argon2`, параметризованные SQL-запросы).

2. **Где хранится состояние и как сценарий решает, запускать ревью или нет?**
   - Состояние хранится в встроенной n8n **Data Table** `reviewed_prs` (колонки: `pr_id`, `repo`, `model`, `command`, `reviewed_at`).
   - Перед вызовом LLM выполняется `Check PR in Data Table` (`operation: get`, фильтр `pr_id eq {{ $json.pr_id }}`, `alwaysOutputData: true`).
   - Нода `Evaluate Deduplication` вычисляет `should_skip = meta.check_dedup && already_reviewed`, а `Is Already Reviewed?` (`If`) отсекает дубликаты.
   - После публикации ревью `Save PR to Data Table` (`operation: upsert` по `pr_id`) гарантированно записывает PR без создания дублей строк.

3. **Что происходит при повторном `/make_ai_review` к тому же PR?**
   - Триггер ловит комментарий → `Parse Event & Route` выставляет `check_dedup = true` → `Check PR in Data Table` возвращает строку с `pr_id = "7"` → `Is Already Reviewed?` переходит по ветке `true` в ноду `Skip Duplicate Review` (`status: "skipped_duplicate"`). Ни запрос diff, ни LLM, ни публикация комментария в GitHub не выполняются (подтверждено Execution `#12586`).

4. **★ Как diff разбивается на блоки и как комментарии привязываются к строкам?**
   - `Get PR Metadata` забирает `head.sha` (обязательный `commit_id` для GitHub Review API).
   - `Get PR Diff` забирает raw unified diff (`Accept: application/vnd.github.v3.diff`).
   - `Parse Diff into Hunks` парсит diff построчно: выделяет файлы (`diff --git` / `+++ b/...`) и каждый hunk (`@@ -oldStart,oldCount +newStart,newCount @@`), отслеживая точные номера строк в новом (`newLine`) и старом (`oldLine`) файле. Для каждого блока выбирается целевая строка (`line` — последняя добавленная `+` строка блока, `side: "RIGHT"`, или удалённая `side: "LEFT"` для чистого удаления).
   - Каждый hunk передаётся как отдельный item в AI Agent, после чего `Aggregate Inline Review Comments` собирает единый JSON-пейлоад `POST /repos/{owner}/{repo}/pulls/{pr}/reviews` с массивом `comments: [{ path, line, side, body }]`, благодаря чему GitHub отображает каждый комментарий точечно прямо на соответствующем блоке кода.

## Сценарий живой демонстрации на экзамене

```bash
cd practices/practice_07.1
export GITHUB_TOKEN=<ваш_токен>

# 1. Запустить ревью второй моделью (Claude Sonnet 4.6) на PR #7
make demo-other-review PR=7

# 2. Показать таблицу reviewed_prs в n8n (pr_id = 7 сохранён)
# 3. Запустить повторный /make_ai_review — показать в Executions ветку Skip Duplicate Review
make demo-duplicate-review PR=7

# 4. Показать опубликованные inline-комментарии по блокам кода
make show-reviews PR=7
```
