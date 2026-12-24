import type { ApiErrorPayload, AuditRecord, RubricPreset, RunAuditRequest } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly problems: string[];

  constructor(message: string, status: number, problems: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problems = problems;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(`Сервер вернул некорректный ответ (HTTP ${res.status})`, res.status);
    }
  }
  if (!res.ok) {
    const payload = data as Partial<ApiErrorPayload>;
    throw new ApiError(
      payload.error || `Ошибка сервера (HTTP ${res.status})`,
      res.status,
      Array.isArray(payload.problems) ? payload.problems : [],
    );
  }
  return data as T;
}

export async function fetchPresets(): Promise<RubricPreset[]> {
  const res = await fetch('/api/presets');
  const data = await parseResponse<{ presets: RubricPreset[] }>(res);
  return data.presets;
}

export async function fetchAudits(): Promise<AuditRecord[]> {
  const res = await fetch('/api/audits');
  const data = await parseResponse<{ audits: AuditRecord[] }>(res);
  return data.audits;
}

export async function runAudit(payload: RunAuditRequest): Promise<AuditRecord> {
  const res = await fetch('/api/audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuditRecord>(res);
}

export async function clearAudits(): Promise<void> {
  const res = await fetch('/api/audits', { method: 'DELETE' });
  await parseResponse<{ cleared: boolean }>(res);
}
