import React from 'react';
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import type { AuditFinding } from '../api/types';

export interface FindingDetailDialogProps {
  finding: AuditFinding | null;
  onClose: () => void;
}

export const FindingDetailDialog: React.FC<FindingDetailDialogProps> = ({ finding, onClose }) => {
  return (
    <Dialog
      open={Boolean(finding)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="finding-dialog-title"
    >
      {finding && (
        <>
          <DialogTitle id="finding-dialog-title">Детали правила: {finding.rule}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Chip
                  size="small"
                  label={finding.ok ? 'Пройдено (OK)' : 'Провалено (FAIL)'}
                  color={finding.ok ? 'success' : 'error'}
                />
                <Chip size="small" label={`severity: ${finding.severity}`} variant="outlined" />
                <Chip size="small" label={`kind: ${finding.kind}`} variant="outlined" />
                <Chip size="small" label={`вес: ${finding.weight}`} variant="outlined" />
              </Stack>

              <div>
                <Typography variant="caption" color="text.secondary">
                  Название критерия
                </Typography>
                <Typography variant="subtitle1">{finding.title}</Typography>
              </div>

              <Divider />

              <div>
                <Typography variant="caption" color="text.secondary">
                  Результат проверки файловой системы
                </Typography>
                <Typography variant="body1">{finding.detail}</Typography>
              </div>

              {!finding.ok && (
                <div>
                  <Typography variant="caption" color="text.secondary">
                    Рекомендация к исправлению
                  </Typography>
                  <Typography variant="body2">
                    Проверьте наличие требуемого файла или содержимого в целевой папке и повторите
                    аудит перед сдачей практики.
                  </Typography>
                </div>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} variant="contained">
              Закрыть
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};
