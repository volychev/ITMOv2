# Отчёт по Практике 7.2: Поддержка пользователя с помощью AI-инструментов

## Артефакты и ссылки

- **Workflow 1 (триаж Issues):** [`workflow_1_issues_triage.json`](./workflow_1_issues_triage.json)
- **Sub-workflow классификатора:** [`subworkflow_issue_classifier.json`](./subworkflow_issue_classifier.json)
- **Workflow еженедельной статистики + Δ + AI-комментарий → Gmail:** [`workflow_weekly_statistics.json`](./workflow_weekly_statistics.json)
- **Makefile для демонстрации:** [`Makefile`](./Makefile)
- **Тестовый репозиторий с Issues всех типов:** https://github.com/volychev/ITMOv2/issues
  - Bug: [#16](https://github.com/volychev/ITMOv2/issues/16) (`bug`, `confidence: 0.95`, 1 комментарий)
  - Task: [#17](https://github.com/volychev/ITMOv2/issues/17) (`task`, `confidence: 0.92`, 1 комментарий)
  - Feature: [#18](https://github.com/volychev/ITMOv2/issues/18) (`feature-request`, `confidence: 0.95`, 1 комментарий)
  - Расплывчатый Issue (эскалация): [#19](https://github.com/volychev/ITMOv2/issues/19) (`needs-triage`, `confidence: 0.4`, **0 комментариев**)
- **Workflows в n8n:**
  - Workflow 1: `https://n8n-itmo.cyrweb.ru/workflow/RAbMOBJdkpcii2qg`
  - Sub-workflow классификатора: `https://n8n-itmo.cyrweb.ru/workflow/NwyNaXvZ6g59dQtG`
  - Еженедельная статистика: `https://n8n-itmo.cyrweb.ru/workflow/lv8WWDTSMiY1tVHT`
- **Data Tables в n8n:**
  - `processed_issues` (`Inij80dupj7TNUMZ`) — дедупликация обработанных Issues (4 записи)
  - `weekly_issues_stats` (`SymG1vCyvlNyhcIj`) — история статистики по неделям (2 недели: `2026-12-09..2026-12-16` и `2026-12-16..2026-12-23`)

## Архитектура сценариев

### Часть 1: Workflow 1 + Sub-workflow классификатора

```text
[Workflow 1 — GitHub Issues Triage]
GitHub Issues Trigger (events: issues)
  → Is Issue Opened? (action == "opened" && !pull_request)
  → Check Issue in Data Table (processed_issues)
  → Evaluate Issue Deduplication → Is New Issue?
      ├─ [false] → Skip Duplicate Issue
      └─ [true]  ┬→ Is First-Time Contributor? (author_association == "NONE")
                 │    └─ [true] → Label: first-time-contributor → Welcome Comment (CONTRIBUTING.md)
                 └→ Call Classifier Sub-workflow (Execute Workflow: title, body -> type, confidence)
                      → Compute Final Route (если confidence < 0.8 или unknown -> route = "unknown")
                      → Switch Issue Type
                          ├─ bug     → Label: bug             → Comment: bug     → Save to processed_issues
                          ├─ task    → Label: task            → Comment: task    → Save to processed_issues
                          ├─ feature → Label: feature-request → Comment: feature → Save to processed_issues
                          └─ unknown → Label: needs-triage    → (БЕЗ комментария!) → Save to processed_issues

[Sub-workflow — Issue Classifier]
When Executed by Another Workflow (inputs: title, body)
  → AI Issue Classifier (Basic LLM Chain + OpenAI Chat Model gpt-4.1-mini json_object + Structured Output Parser)
  → Normalize Classifier Output ({ type, confidence })
```

### Часть 2 + ★: Еженедельная статистика → Data Table (Δ) → AI-комментарий → Gmail

```text
Weekly Cron (0 9 * * MON) / Manual Trigger
  → Compute Week Window (since = now - 7d, week_start, week_end)
  → GH API 1: Issues (7d)          (GET /issues?state=all&since=...)
  → GH API 2: Closed Issues (7d)   (GET /issues?state=closed&since=...)
  → GH API 3: Pull Requests (7d)   (GET /pulls?state=all&sort=updated...)
  → GH API 4: Issue Comments (7d)  (GET /issues/comments?since=...)
  → Read Previous Week Stats       (Data Table: weekly_issues_stats)
  → Group Stats & Compute Delta    (Code: группировка по типу и автору + расчёт Δ к прошлой неделе)
  → Save Weekly Stats to Data Table (upsert текущей недели в weekly_issues_stats)
  → AI Weekly Annotation           (Basic LLM Chain + gpt-4.1-mini: генерация «AI-комментарий недели»)
  → Build HTML Email Report        (Code: HTML-письмо с KPI, таблицами по типам/Δ и авторам + AI-блок)
  → Send Weekly Report (Gmail)     (Gmail node OAuth2 -> volychevk@gmail.com)
```

## Подтверждение выполнения критериев (16 / 16 баллов)

| # | Критерий | Баллы | Реальное подтверждение |
|---|---|---:|---|
| 1 | Открытый Issue классифицируется как `bug` / `task` / `feature`, лейбл проставлен | 2 | Issues [#16](https://github.com/volychev/ITMOv2/issues/16) (`bug`), [#17](https://github.com/volychev/ITMOv2/issues/17) (`task`), [#18](https://github.com/volychev/ITMOv2/issues/18) (`feature-request`) |
| 2 | Issue с `confidence < 0.8` получает лейбл `needs-triage` без комментария | 1 | Issue [#19](https://github.com/volychev/ITMOv2/issues/19) («Иногда не работает»): `confidence = 0.4`, лейбл `needs-triage`, `comments = 0` |
| 3 | Классификатор вынесен в Sub-workflow и вызывается через Execute Workflow node | 2 | Sub-workflow `NwyNaXvZ6g59dQtG`, Executions `#12627`, `#12630`, `#12636`, `#12640` (`success`), вызваны из Workflow 1 |
| 4 | Cron-триггер `0 9 * * MON` настроен, 4 запроса к GitHub API возвращают данные за неделю | 2 | Workflow `lv8WWDTSMiY1tVHT` активен, Execution `#12675` (`success`): все 4 GH API ноды отработали |
| 5 | Code node группирует статистику по типу и по автору | 2 | Нода `Group Stats & Compute Delta` в Execution `#12675` формирует `by_type` и `by_author` |
| 6 | HTML-письмо с таблицей статистики пришло через Gmail node | 2 | Нода `Send Weekly Report (Gmail)` в Execution `#12675` → `id: "1a2a4741ac75b187"`, `labelIds: ["UNREAD", "SENT", "INBOX"]` |
| 7 | ★ Статистика недели сохраняется в Data Table | 1 | Таблица `weekly_issues_stats` содержит 2 недели (`2026-12-09..16` и `2026-12-16..23`) |
| 8 | ★ В письме показан Δ к прошлой неделе, рассчитанный по данным из Data Table | 2 | В HTML-таблице и KPI-карточках выведены колонки «Эта неделя / Прошлая неделя / Δ» |
| 9 | ★ В письме есть блок «AI-комментарий недели», сгенерированный AI по статистике и Δ | 2 | Нода `AI Weekly Annotation` (`Basic LLM Chain`) сгенерировала аннотацию, выведена в синем блоке «🤖 AI-комментарий недели» |

## Скриншоты-доказательства

- [Execution #12639 — Workflow 1 (триаж GitHub Issues)](./evidence/01_exec_wf1_triage.png)
- [Execution #12640 — Sub-workflow классификатора (`type` + `confidence`)](./evidence/02_exec_subworkflow_classifier.png)
- [Data Table `processed_issues` — 4 обработанных Issue](./evidence/03_datatable_processed_issues.png)
- [Execution #12675 — Еженедельная статистика + Δ + AI-комментарий + отправка в Gmail](./evidence/04_exec_weekly_stats.png)
- [Data Table `weekly_issues_stats` — статистика за 2 недели](./evidence/05_datatable_weekly_stats.png)
- [GitHub Issues — список тестовых Issues (#16–#19) с лейблами](./evidence/06_github_issues_list.png)
- [GitHub Issue #19 — эскалация `needs-triage` без комментария](./evidence/07_github_issue19_needs_triage.png)

> Также сделай 1 скриншот полученного HTML-письма из своего почтового ящика `volychevk@gmail.com` и сохрани как `evidence/08_gmail_weekly_report.png`.

## Ответы на вопросы для защиты ревьюверу

1. **Как классификатор возвращает тип и confidence и как Switch выбирает ветку?**
   - В Sub-workflow нода `AI Issue Classifier` (`Basic LLM Chain`) подключена к `OpenAI Chat Model` (`openai/gpt-4.1-mini` с `responseFormat: "json_object"`) и `Structured Output Parser` с JSON-схемой `{ type: enum[bug, task, feature, unknown], confidence: number }`.
   - После возврата в основной Workflow 1 нода `Compute Final Route` применяет правило эскалации: если `confidence < 0.8` или тип не входит в `['bug', 'task', 'feature']`, назначается `route = 'unknown'`. Затем `Switch Issue Type` распределяет по 4 веткам.

2. **Почему Issue #19 попал в `needs-triage` и почему на него нет комментария?**
   - Заголовок «Иногда не работает» и расплывчатое тело не содержат шагов воспроизведения и контекста — классификатор вернул `type: "unknown"`, `confidence: 0.4` (< 0.8).
   - Ветка `unknown` подключена только к `Label: needs-triage` → `Save Issue to Data Table` и намеренно не содержит ноду публикации комментария, чтобы не вводить пользователя в заблуждение автоматическим ответом при низкой уверенности модели.

3. **Как основной сценарий вызывает Sub-workflow и что передаётся между ними?**
   - В Workflow 1 нода `Call Classifier Sub-workflow` (`Execute Workflow`) вызывает опубликованный Sub-workflow `Practice 7.2: Sub-workflow Issue Classifier`, передавая через `workflowInputs` два поля: `title` и `body`.
   - Sub-workflow принимает их через `When Executed by Another Workflow` (`Execute Workflow Trigger`) и возвращает нормализованный JSON `{ type, confidence }`.

4. **Какие 4 запроса к GitHub API собирают статистику и как Code node её группирует?**
   - 1) `GET /repos/volychev/ITMOv2/issues?state=all&since=...` — все обновлённые/созданные Issues за 7 дней (фильтруются `!pull_request` и `created_at >= since`).
   - 2) `GET /repos/volychev/ITMOv2/issues?state=closed&since=...` — закрытые Issues за 7 дней.
   - 3) `GET /repos/volychev/ITMOv2/pulls?state=all&sort=updated&direction=desc` — открытые и смёрдженные PR за 7 дней.
   - 4) `GET /repos/volychev/ITMOv2/issues/comments?since=...` — комментарии за 7 дней.
   - Каждая HTTP-нода настроена с `executeOnce: true`, чтобы не дублировать запросы при возврате массива элементов. Code node `Group Stats & Compute Delta` (`runOnceForAllItems`) собирает выходы всех 4 нод, классифицирует Issues по их лейблам (`bug`, `task`, `feature-request`, `needs-triage`) и агрегирует два среза: `by_type` и `by_author`.

5. **★ Откуда берутся данные прошлой недели и на основе чего LLM пишет аннотацию?**
   - Нода `Read Previous Week Stats` читает все записи из Data Table `weekly_issues_stats`.
   - `Group Stats & Compute Delta` отфильтровывает записи, где `week_end !== current_week_end`, берёт самую свежую прошлую неделю (`2026-12-09..2026-12-16`) и вычисляет `Δ = current - prev` для каждой метрики.
   - Затем `Save Weekly Stats to Data Table` (`upsert` по `week_end`) сохраняет текущую неделю, а `AI Weekly Annotation` (`Basic LLM Chain`) получает в промпт все метрики текущей недели, `Δ` к прошлой неделе и разбивку по авторам, формируя блок «AI-комментарий недели» для HTML-письма.

## Сценарий живой демонстрации на экзамене

```bash
cd practices/practice_07.2
export GITHUB_TOKEN=<ваш_токен>

# Создать тестовые Issues (по одному каждого типа + расплывчатый)
make demo-all-issues

# Через ~15 сек проверить проставленные лейблы и отсутствие комментария на расплывчатом Issue
make show-issues
```
Для демонстрации еженедельного отчёта: открыть `Practice 7.2: Weekly GitHub Issues Statistics` в n8n, нажать **Execute workflow** (или показать Execution `#12675`), показать Data Table `weekly_issues_stats` (2 недели) и пришедшее HTML-письмо в Gmail `volychevk@gmail.com`.
