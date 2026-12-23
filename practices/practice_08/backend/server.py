"""Rubrica Studio HTTP API — real Python backend wrapping rubrica + n8n AI review."""

from __future__ import annotations

import json
import os
import sys
import tempfile
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
PRACTICE_DIR = HERE.parent
REPO_ROOT = PRACTICE_DIR.parent.parent
RUBRICA_SRC = REPO_ROOT / "practices" / "practice_04" / "rubrica" / "src"

if str(RUBRICA_SRC) not in sys.path:
    sys.path.insert(0, str(RUBRICA_SRC))

from rubrica.core import audit as run_rubrica_audit  # noqa: E402
from rubrica.spec import SpecError, load_spec  # noqa: E402
from rubrica.validate import InputRejected, validate_target  # noqa: E402

N8N_WEBHOOK_URL = os.environ.get(
    "RUBRICA_N8N_WEBHOOK",
    "https://n8n-itmo.cyrweb.ru/webhook/rubrica-ai-review",
)
RUBRICS_DIR = HERE / "rubrics"

PRESET_META: dict[str, dict[str, str]] = {
    "practice_04": {
        "defaultTarget": "practices/practice_04/rubrica",
        "description": "Полная проверка проекта rubrica (AGENTS.md, skill, hook, MCP, evidence)",
    },
    "practice_08": {
        "defaultTarget": "practices/practice_08",
        "description": "Самоаудит Практики 8 (макет, MUI тема, бэкенд, n8n workflow, тесты)",
    },
    "python_repo_hygiene": {
        "defaultTarget": "practices/practice_06",
        "description": "Универсальный чек-лист гигиены папки сдачи (README, Makefile, REPORT, evidence)",
    },
}

AUDIT_HISTORY: list[dict[str, Any]] = []


def load_presets() -> list[dict[str, Any]]:
    presets: list[dict[str, Any]] = []
    for path in sorted(RUBRICS_DIR.glob("*.yaml")):
        raw = path.read_text(encoding="utf-8")
        spec = load_spec(path)
        meta = PRESET_META.get(spec.id, {})
        presets.append(
            {
                "id": spec.id,
                "title": spec.title,
                "defaultTarget": meta.get("defaultTarget", "practices/practice_04/rubrica"),
                "description": meta.get("description", f"Рубрика {spec.id} ({len(spec.rules)} правил)"),
                "rulesCount": len(spec.rules),
                "yaml": raw,
            }
        )
    return presets


def resolve_target_path(raw_target: str) -> str:
    cleaned = raw_target.strip()
    if not cleaned:
        return ""
    p = Path(cleaned)
    if p.is_absolute():
        return cleaned
    return str((REPO_ROOT / cleaned))


def fetch_n8n_ai_review(report_dict: dict[str, Any]) -> dict[str, Any]:
    """Фича B: деградация при отказе зависимости — ошибка n8n не ломает вердикт аудита."""
    payload = json.dumps(report_dict).encode("utf-8")
    req = urllib.request.Request(
        N8N_WEBHOOK_URL,
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "rubrica-studio/1.0"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            data = json.loads(raw)
            return {
                "status": data.get("status", "ok"),
                "source": data.get("source", "n8n-itmo.cyrweb.ru"),
                "model": data.get("model", "openai/gpt-4.1-mini"),
                "verdict": data.get("verdict", "READY"),
                "summary": data.get("summary", ""),
                "generatedAt": data.get("generated_at", datetime.now(timezone.utc).isoformat()),
            }
    except urllib.error.HTTPError as exc:
        return {
            "status": "degraded",
            "source": "n8n-itmo.cyrweb.ru",
            "summary": f"AI-рецензия временно недоступна (HTTP {exc.code}). Вердикт аудита остаётся актуальным.",
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "status": "degraded",
            "source": "n8n-itmo.cyrweb.ru",
            "summary": f"Не удалось связаться с n8n ({type(exc).__name__}). Вердикт аудита остаётся актуальным.",
        }


class RubricaHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, data: Any) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        if path == "/mockup":
            html_path = PRACTICE_DIR / "mockup" / "rubrica-studio-mockup.html"
            raw = html_path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        if path == "/api/health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "engine": "rubrica",
                    "repoRoot": str(REPO_ROOT),
                    "n8nWebhook": N8N_WEBHOOK_URL,
                },
            )
            return
        if path == "/api/presets":
            self._send_json(200, {"presets": load_presets()})
            return
        if path == "/api/audits":
            self._send_json(200, {"audits": AUDIT_HISTORY})
            return
        self._send_json(404, {"error": f"Неизвестный маршрут: {path}"})

    def do_DELETE(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        if path == "/api/audits":
            AUDIT_HISTORY.clear()
            self._send_json(200, {"cleared": True, "audits": []})
            return
        self._send_json(404, {"error": f"Неизвестный маршрут: {path}"})

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        if path != "/api/audit":
            self._send_json(404, {"error": f"Неизвестный маршрут: {path}"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
            body = json.loads(raw_body)
        except Exception:  # noqa: BLE001
            self._send_json(400, {"error": "Тело запроса должно быть валидным JSON"})
            return

        raw_target = str(body.get("target") or "").strip()
        yaml_content = str(body.get("yamlContent") or "").strip()
        with_ai_review = bool(body.get("withAiReview", False))

        if not raw_target:
            self._send_json(422, {"error": "Укажите путь к папке для аудита", "problems": ["target не заполнен"]})
            return
        if any(ch.isspace() for ch in raw_target):
            self._send_json(
                422,
                {"error": "Путь не должен содержать пробелы", "problems": ["путь содержит пробелы"]},
            )
            return
        if not yaml_content:
            self._send_json(422, {"error": "YAML-рубрика не может быть пустой", "problems": ["yamlContent пуст"]})
            return

        # Feature A: validate target path using real rubrica.validate
        resolved_str = resolve_target_path(raw_target)
        try:
            validated_path, notes = validate_target(resolved_str)
        except InputRejected as exc:
            self._send_json(422, {"error": str(exc), "problems": [str(exc)]})
            return

        # Feature A: validate YAML rubric using real rubrica.spec.load_spec
        tmp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", suffix=".yaml", delete=False, encoding="utf-8") as tmp:
                tmp.write(yaml_content)
                tmp_path = Path(tmp.name)
            spec = load_spec(tmp_path)
        except SpecError as exc:
            self._send_json(
                422,
                {"error": str(exc), "problems": exc.problems or [str(exc)]},
            )
            return
        finally:
            if tmp_path and tmp_path.exists():
                tmp_path.unlink(missing_ok=True)

        # Core audit
        report = run_rubrica_audit(spec, validated_path)
        report_dict = report.as_dict()
        report_dict["target"] = raw_target
        report_dict["resolvedTarget"] = str(validated_path)
        report_dict["notes"] = notes

        # Optional n8n AI review (Feature B graceful degradation)
        ai_review = fetch_n8n_ai_review(report_dict) if with_ai_review else None

        verdict = "PASS" if report.exit_code == 0 else ("BLOCKER" if report.exit_code == 2 else "FAIL")
        record = {
            "id": str(uuid.uuid4())[:8],
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "verdict": verdict,
            "withAiReview": with_ai_review,
            "aiReview": ai_review,
            **report_dict,
        }
        AUDIT_HISTORY.insert(0, record)
        del AUDIT_HISTORY[25:]

        self._send_json(200, record)

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        sys.stderr.write(f"[rubrica-api] {self.address_string()} - {format % args}\n")


def main() -> None:
    port = int(os.environ.get("RUBRICA_API_PORT", "8088"))
    server = ThreadingHTTPServer(("127.0.0.1", port), RubricaHandler)
    print(f"Rubrica Studio API listening on http://127.0.0.1:{port} (repo={REPO_ROOT})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
