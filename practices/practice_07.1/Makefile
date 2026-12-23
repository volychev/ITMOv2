REPO ?= volychev/ITMOv2
PR ?= 7

.PHONY: help check-token demo-other-review demo-duplicate-review show-reviews

help:
	@echo "Practice 7.1 — AI Code Review Assistant demo commands:"
	@echo "  make demo-other-review PR=7       # Post /make_other_ai_review (2nd model: Claude Sonnet 4.6)"
	@echo "  make demo-duplicate-review PR=7   # Post /make_ai_review (deduplicated via Data Table)"
	@echo "  make show-reviews PR=7            # Show PR reviews & inline hunk comments"
	@echo ""
	@echo "Requires: export GITHUB_TOKEN=ghp_..."

check-token:
	@test -n "$(GITHUB_TOKEN)" || (echo "ERROR: set GITHUB_TOKEN env var first (export GITHUB_TOKEN=ghp_...)" && exit 1)

demo-other-review: check-token
	@echo "Posting /make_other_ai_review to $(REPO)#$(PR)..."
	@curl -sS -X POST \
		-H "Authorization: Bearer $(GITHUB_TOKEN)" \
		-H "Accept: application/vnd.github+json" \
		-d '{"body":"/make_other_ai_review"}' \
		"https://api.github.com/repos/$(REPO)/issues/$(PR)/comments" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Posted comment:', d.get('html_url'))"

demo-duplicate-review: check-token
	@echo "Posting duplicate /make_ai_review to $(REPO)#$(PR) (should be skipped by Data Table dedup)..."
	@curl -sS -X POST \
		-H "Authorization: Bearer $(GITHUB_TOKEN)" \
		-H "Accept: application/vnd.github+json" \
		-d '{"body":"/make_ai_review"}' \
		"https://api.github.com/repos/$(REPO)/issues/$(PR)/comments" \
		| python3 -c "import sys,json; d=json.load(sys.stdin); print('Posted comment:', d.get('html_url'))"

show-reviews: check-token
	@echo "=== Reviews on $(REPO)#$(PR) ==="
	@curl -sS -H "Authorization: Bearer $(GITHUB_TOKEN)" \
		-H "Accept: application/vnd.github+json" \
		"https://api.github.com/repos/$(REPO)/pulls/$(PR)/reviews" \
		| python3 -c "import sys,json; [print(f'- Review #{r[\"id\"]} ({r[\"state\"]}):', (r.get('body') or '').splitlines()[0] if r.get('body') else '') for r in json.load(sys.stdin)]"
	@echo "=== Inline Hunk Comments on $(REPO)#$(PR) ==="
	@curl -sS -H "Authorization: Bearer $(GITHUB_TOKEN)" \
		-H "Accept: application/vnd.github+json" \
		"https://api.github.com/repos/$(REPO)/pulls/$(PR)/comments" \
		| python3 -c "import sys,json; [print(f'- {c[\"path\"]}:{c.get(\"line\") or c.get(\"original_line\")} ->', (c.get('body') or '').splitlines()[0][:100]) for c in json.load(sys.stdin)]"
