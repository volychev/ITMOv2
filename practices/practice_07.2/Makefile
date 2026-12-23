REPO ?= volychev/ITMOv2

.PHONY: help check-token demo-issue-bug demo-issue-task demo-issue-feature demo-issue-vague demo-all-issues show-issues

help:
	@echo "Practice 7.2 — GitHub Issues Triage & Weekly Stats demo commands:"
	@echo "  make demo-issue-bug       # Create a clear bug Issue (-> label: bug + comment)"
	@echo "  make demo-issue-task      # Create a clear task Issue (-> label: task + comment)"
	@echo "  make demo-issue-feature   # Create a clear feature Issue (-> label: feature-request + comment)"
	@echo "  make demo-issue-vague     # Create a vague Issue (-> label: needs-triage, NO comment)"
	@echo "  make demo-all-issues      # Create all 4 demo Issues sequentially"
	@echo "  make show-issues          # Show open Issues with labels and comment counts"
	@echo ""
	@echo "Requires: export GITHUB_TOKEN=ghp_..."

check-token:
	@test -n "$(GITHUB_TOKEN)" || (echo "ERROR: set GITHUB_TOKEN env var first (export GITHUB_TOKEN=ghp_...)" && exit 1)

demo-issue-bug: check-token
	@curl -sS -X POST -H "Authorization: Bearer $(GITHUB_TOKEN)" -H "Accept: application/vnd.github+json" \
		-d '{"title":"Demo Bug: ZeroDivisionError при пустом списке товаров","body":"Шаги воспроизведения:\n1. Передать prices=[] в calculate_average_price().\nОжидаемо: 0.0.\nФактически: ZeroDivisionError."}' \
		"https://api.github.com/repos/$(REPO)/issues" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Created bug Issue:', d.get('html_url'))"

demo-issue-task: check-token
	@curl -sS -X POST -H "Authorization: Bearer $(GITHUB_TOKEN)" -H "Accept: application/vnd.github+json" \
		-d '{"title":"Demo Task: Добавить описание Makefile в README.md","body":"Нужно задокументировать команды Makefile для запуска линтера и тестов."}' \
		"https://api.github.com/repos/$(REPO)/issues" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Created task Issue:', d.get('html_url'))"

demo-issue-feature: check-token
	@curl -sS -X POST -H "Authorization: Bearer $(GITHUB_TOKEN)" -H "Accept: application/vnd.github+json" \
		-d '{"title":"Demo Feature: Экспорт отчётов в CSV и поддержка Telegram","body":"Предлагаю добавить экспорт еженедельной статистики в CSV и дублирование отчётов в Telegram."}' \
		"https://api.github.com/repos/$(REPO)/issues" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Created feature Issue:', d.get('html_url'))"

demo-issue-vague: check-token
	@curl -sS -X POST -H "Authorization: Bearer $(GITHUB_TOKEN)" -H "Accept: application/vnd.github+json" \
		-d '{"title":"Иногда не работает","body":"Вчера было нормально, а сегодня что-то странное. Посмотрите пожалуйста."}' \
		"https://api.github.com/repos/$(REPO)/issues" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Created vague Issue:', d.get('html_url'))"

demo-all-issues: demo-issue-bug demo-issue-task demo-issue-feature demo-issue-vague

show-issues: check-token
	@curl -sS -H "Authorization: Bearer $(GITHUB_TOKEN)" -H "Accept: application/vnd.github+json" \
		"https://api.github.com/repos/$(REPO)/issues?state=open&per_page=20" \
		| python3 -c "import sys,json; [print(f'#{i[\"number\"]} [{i[\"title\"]}] labels={[l[\"name\"] for l in i[\"labels\"]]} comments={i[\"comments\"]}') for i in json.load(sys.stdin) if 'pull_request' not in i]"
