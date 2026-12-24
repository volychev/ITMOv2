export type FindingSeverity = 'blocker' | 'major' | 'minor';

export type AuditVerdict = 'PASS' | 'FAIL' | 'BLOCKER';

export interface RubricPreset {
  id: string;
  title: string;
  defaultTarget: string;
  description: string;
  rulesCount: number;
  yaml: string;
}

export interface AuditFinding {
  rule: string;
  kind: string;
  severity: FindingSeverity;
  ok: boolean;
  title: string;
  detail: string;
  weight: number;
}

export interface AiReviewResult {
  status: 'ok' | 'degraded';
  source: string;
  model?: string;
  verdict?: string;
  summary: string;
  generatedAt?: string;
}

export interface AuditRecord {
  id: string;
  createdAt: string;
  verdict: AuditVerdict;
  spec: string;
  spec_title: string;
  target: string;
  resolvedTarget?: string;
  score: number;
  max_score: number;
  passed: number;
  failed: number;
  blockers: number;
  exit_code: number;
  findings: AuditFinding[];
  warnings: string[];
  notes?: string[];
  withAiReview: boolean;
  aiReview: AiReviewResult | null;
}

export interface RunAuditRequest {
  target: string;
  presetId?: string;
  yamlContent: string;
  withAiReview: boolean;
}

export interface ApiErrorPayload {
  error: string;
  problems?: string[];
}
