import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import type { RubricPreset, RunAuditRequest } from '../api/types';
import { type AuditFormErrors, hasFormErrors, validateAuditForm } from '../utils/validation';

export interface AuditFormProps {
  presets: RubricPreset[];
  selectedPresetId: string;
  target: string;
  yamlContent: string;
  withAiReview: boolean;
  isSubmitting: boolean;
  onPresetChange: (presetId: string) => void;
  onTargetChange: (value: string) => void;
  onYamlChange: (value: string) => void;
  onWithAiReviewChange: (value: boolean) => void;
  onSubmit: (request: RunAuditRequest) => Promise<void>;
}

export const AuditForm: React.FC<AuditFormProps> = ({
  presets,
  selectedPresetId,
  target,
  yamlContent,
  withAiReview,
  isSubmitting,
  onPresetChange,
  onTargetChange,
  onYamlChange,
  onWithAiReviewChange,
  onSubmit,
}) => {
  const [errors, setErrors] = useState<AuditFormErrors>({});
  // Синхронный ref-лок исключает повторную отправку даже при двойном клике/Enter в одном тике до ре-рендера.
  const submittingRef = useRef(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) {
      return;
    }

    const validationErrors = validateAuditForm({ target, yamlContent });
    setErrors(validationErrors);
    if (hasFormErrors(validationErrors)) {
      return;
    }

    submittingRef.current = true;
    try {
      await onSubmit({
        target: target.trim(),
        presetId: selectedPresetId || undefined,
        yamlContent,
        withAiReview,
      });
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" component="h2" gutterBottom>
          Параметры аудита
        </Typography>

        <Box component="form" onSubmit={handleSubmit} noValidate aria-label="Форма запуска аудита">
          <Stack spacing={2}>
            <FormControl fullWidth size="small" disabled={isSubmitting || presets.length === 0}>
              <InputLabel id="preset-select-label">Пресет рубрики</InputLabel>
              <Select
                labelId="preset-select-label"
                id="preset-select"
                label="Пресет рубрики"
                value={selectedPresetId}
                onChange={(e) => {
                  setErrors({});
                  onPresetChange(String(e.target.value));
                }}
              >
                {presets.map((preset) => (
                  <MenuItem key={preset.id} value={preset.id}>
                    {preset.title} ({preset.rulesCount} правил)
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              id="target-path-input"
              label="Путь к папке сдачи"
              required
              value={target}
              disabled={isSubmitting}
              error={Boolean(errors.target)}
              helperText={
                errors.target || 'Относительно корня ITMOv2 или абсолютный путь без пробелов'
              }
              placeholder="practices/practice_04/rubrica"
              onChange={(e) => {
                onTargetChange(e.target.value);
                if (errors.target) {
                  setErrors((prev) => ({ ...prev, target: undefined }));
                }
              }}
              inputProps={{ 'aria-invalid': Boolean(errors.target) }}
            />

            <TextField
              id="yaml-rubric-input"
              label="YAML-рубрика"
              required
              multiline
              minRows={6}
              maxRows={12}
              value={yamlContent}
              disabled={isSubmitting}
              error={Boolean(errors.yamlContent)}
              helperText={errors.yamlContent || 'Можно использовать пресет или отредактировать правила'}
              onChange={(e) => {
                onYamlChange(e.target.value);
                if (errors.yamlContent) {
                  setErrors((prev) => ({ ...prev, yamlContent: undefined }));
                }
              }}
              slotProps={{
                input: {
                  sx: {
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
                    fontSize: '0.8rem',
                  },
                },
              }}
              inputProps={{ 'aria-invalid': Boolean(errors.yamlContent) }}
            />

            <FormControlLabel
              control={
                <Switch
                  id="ai-review-switch"
                  checked={withAiReview}
                  disabled={isSubmitting}
                  onChange={(e) => onWithAiReviewChange(e.target.checked)}
                />
              }
              label="Запросить AI-рецензию через n8n webhook"
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={isSubmitting}
              startIcon={
                isSubmitting ? (
                  <CircularProgress size={18} color="inherit" aria-label="Загрузка" />
                ) : (
                  <PlayArrowRoundedIcon />
                )
              }
            >
              {isSubmitting ? 'Выполняется аудит...' : 'Запустить аудит'}
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
};
