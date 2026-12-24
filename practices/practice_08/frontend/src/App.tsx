import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AlertTitle,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { clearAudits, fetchAudits, fetchPresets, runAudit } from './api/client';
import type { AuditFinding, AuditRecord, RubricPreset, RunAuditRequest } from './api/types';
import { AuditForm } from './components/AuditForm';
import { AuditHistoryPanel } from './components/AuditHistoryPanel';
import { AuditResultCard } from './components/AuditResultCard';
import { FindingDetailDialog } from './components/FindingDetailDialog';

export const App: React.FC = () => {
  const [presets, setPresets] = useState<RubricPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [target, setTarget] = useState('');
  const [yamlContent, setYamlContent] = useState('');
  const [withAiReview, setWithAiReview] = useState(true);

  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [activeAudit, setActiveAudit] = useState<AuditRecord | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<AuditFinding | null>(null);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<RunAuditRequest | null>(null);

  const loadInitialData = useCallback(async () => {
    setIsInitialLoading(true);
    setErrorMessage(null);
    try {
      const [loadedPresets, loadedAudits] = await Promise.all([fetchPresets(), fetchAudits()]);
      setPresets(loadedPresets);
      if (loadedPresets.length > 0) {
        const first = loadedPresets[0];
        setSelectedPresetId(first.id);
        setTarget(first.defaultTarget);
        setYamlContent(first.yaml);
      }
      setAudits(loadedAudits);
      if (loadedAudits.length > 0) {
        setActiveAudit(loadedAudits[0]);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не удалось загрузить пресеты рубрик с сервера',
      );
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = presets.find((p) => p.id === presetId);
    if (preset) {
      setTarget(preset.defaultTarget);
      setYamlContent(preset.yaml);
    }
  };

  const executeAudit = useCallback(async (request: RunAuditRequest) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setLastRequest(request);
    try {
      const record = await runAudit(request);
      setActiveAudit(record);
      setAudits((prev) => [record, ...prev.filter((a) => a.id !== record.id)]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Непредвиденная ошибка при выполнении аудита',
      );
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const handleRetry = () => {
    if (lastRequest) {
      void executeAudit(lastRequest);
    } else {
      void loadInitialData();
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearAudits();
      setAudits([]);
      setActiveAudit(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Не удалось очистить историю');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" color="primary" elevation={1}>
        <Toolbar sx={{ gap: 1.5, flexWrap: 'wrap', py: 0.5 }}>
          <VerifiedUserOutlinedIcon />
          <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
            Rubrica Studio
          </Typography>
          <Chip
            size="small"
            label="Material UI (MUI)"
            sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#fff' }}
          />
          <Chip
            size="small"
            label="n8n AI Reviewer"
            sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#fff' }}
          />
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '380px minmax(0, 1fr)' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <AuditForm
              presets={presets}
              selectedPresetId={selectedPresetId}
              target={target}
              yamlContent={yamlContent}
              withAiReview={withAiReview}
              isSubmitting={isSubmitting}
              onPresetChange={handlePresetChange}
              onTargetChange={setTarget}
              onYamlChange={setYamlContent}
              onWithAiReviewChange={setWithAiReview}
              onSubmit={executeAudit}
            />

            <AuditHistoryPanel
              audits={audits}
              activeAuditId={activeAudit?.id ?? null}
              onSelectAudit={setActiveAudit}
              onClearHistory={handleClearHistory}
            />
          </Stack>

          <Stack spacing={2} sx={{ minWidth: 0 }}>
            {errorMessage && (
              <Alert
                severity="error"
                role="alert"
                action={
                  <Button
                    color="inherit"
                    size="small"
                    startIcon={<RefreshRoundedIcon />}
                    onClick={handleRetry}
                    disabled={isSubmitting}
                  >
                    Повторить попытку
                  </Button>
                }
              >
                <AlertTitle>Ошибка выполнения аудита</AlertTitle>
                {errorMessage}
              </Alert>
            )}

            {isSubmitting || isInitialLoading ? (
              <Card data-testid="loading-state">
                <CardContent sx={{ textAlign: 'center', py: 7 }}>
                  <CircularProgress size={40} sx={{ mb: 2 }} />
                  <Typography variant="h6" gutterBottom>
                    {isSubmitting
                      ? lastRequest?.withAiReview
                        ? 'Проверяем папку и запрашиваем n8n...'
                        : 'Выполняем локальный аудит папки...'
                      : 'Загружаем пресеты рубрик...'}
                  </Typography>
                  <Typography variant="body2">
                    {isSubmitting
                      ? lastRequest?.withAiReview
                        ? 'Выполняются правила рубрики и генерация AI-рецензии.'
                        : 'Выполняются локальные правила рубрики без обращения к n8n.'
                      : 'Подключаемся к локальному движку rubrica.'}
                  </Typography>
                </CardContent>
              </Card>
            ) : activeAudit ? (
              <AuditResultCard record={activeAudit} onSelectFinding={setSelectedFinding} />
            ) : (
              <Card
                sx={{
                  borderStyle: 'dashed',
                  borderWidth: 2,
                  textAlign: 'center',
                  py: 7,
                  px: 3,
                }}
                data-testid="empty-result-state"
              >
                <FolderOpenOutlinedIcon sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
                <Typography variant="h6" gutterBottom>
                  Аудит ещё не запускался
                </Typography>
                <Typography variant="body2" maxWidth={480} mx="auto">
                  Выберите пресет рубрики, укажите путь к папке сдачи и нажмите «Запустить аудит» —
                  система проверит файлы через движок <code>rubrica</code> и при необходимости
                  запросит AI-рецензию через n8n.
                </Typography>
              </Card>
            )}
          </Stack>
        </Box>
      </Container>

      <FindingDetailDialog finding={selectedFinding} onClose={() => setSelectedFinding(null)} />
    </Box>
  );
};
