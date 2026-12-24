import React, { useMemo, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  FormControlLabel,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import type { AuditFinding, AuditRecord, FindingSeverity } from '../api/types';

export interface AuditResultCardProps {
  record: AuditRecord;
  onSelectFinding: (finding: AuditFinding) => void;
}

const verdictChipProps: Record<
  AuditRecord['verdict'],
  { color: 'success' | 'warning' | 'error'; label: string }
> = {
  PASS: { color: 'success', label: 'PASS' },
  FAIL: { color: 'warning', label: 'FAIL' },
  BLOCKER: { color: 'error', label: 'BLOCKER' },
};

export const AuditResultCard: React.FC<AuditResultCardProps> = ({ record, onSelectFinding }) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | FindingSeverity>('all');
  const [onlyFailed, setOnlyFailed] = useState(false);

  const percentage =
    record.max_score > 0 ? Math.round((record.score / record.max_score) * 100) : 100;

  const filteredFindings = useMemo(() => {
    return record.findings.filter((f) => {
      if (onlyFailed && f.ok) return false;
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      return true;
    });
  }, [record.findings, onlyFailed, severityFilter]);

  const vProps = verdictChipProps[record.verdict];

  return (
    <Card>
      <CardContent>
        <Stack spacing={2.5}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1}
          >
            <Box>
              <Typography variant="h6" component="h2">
                {record.spec_title}
              </Typography>
              <Typography variant="body2">
                Папка: <code>{record.target}</code> · Пройдено: {record.passed}/{record.findings.length}{' '}
                · Код возврата: {record.exit_code}
              </Typography>
            </Box>

            <Chip
              label={`${vProps.label} · ${record.score} / ${record.max_score}`}
              color={vProps.color}
              data-testid="verdict-chip"
            />
          </Stack>

          <Box>
            <Stack direction="row" justifyContent="space-between" mb={0.5}>
              <Typography variant="caption" color="text.secondary">
                Итоговый балл по рубрике
              </Typography>
              <Typography variant="caption" fontWeight={700}>
                {percentage}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={percentage}
              color={vProps.color}
              sx={{ height: 10, borderRadius: 999 }}
            />
          </Box>

          {record.warnings.length > 0 && (
            <Alert severity="warning">
              <AlertTitle>Предупреждения аудитора</AlertTitle>
              {record.warnings.join('; ')}
            </Alert>
          )}

          {record.aiReview && (
            <Alert
              severity={record.aiReview.status === 'ok' ? 'info' : 'warning'}
              icon={<SmartToyOutlinedIcon />}
              data-testid="ai-review-box"
            >
              <AlertTitle>
                AI-рецензия ({record.aiReview.source}
                {record.aiReview.model ? ` · ${record.aiReview.model}` : ''})
              </AlertTitle>
              {record.aiReview.summary}
            </Alert>
          )}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1.5}
          >
            <Typography variant="subtitle1" component="h3">
              Находки ({filteredFindings.length} из {record.findings.length})
            </Typography>

            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="severity-filter-label">Важность</InputLabel>
                <Select
                  labelId="severity-filter-label"
                  id="severity-filter"
                  label="Важность"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as 'all' | FindingSeverity)}
                >
                  <MenuItem value="all">Все уровни</MenuItem>
                  <MenuItem value="blocker">blocker</MenuItem>
                  <MenuItem value="major">major</MenuItem>
                  <MenuItem value="minor">minor</MenuItem>
                </Select>
              </FormControl>

              <FormControlLabel
                control={
                  <Switch
                    id="only-failed-switch"
                    checked={onlyFailed}
                    onChange={(e) => setOnlyFailed(e.target.checked)}
                  />
                }
                label="Только провалы"
              />
            </Stack>
          </Stack>

          {filteredFindings.length === 0 ? (
            <Box
              sx={{
                py: 4,
                px: 2,
                textAlign: 'center',
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 2,
              }}
              data-testid="empty-findings-state"
            >
              <Typography variant="subtitle2" gutterBottom>
                По выбранному фильтру находок нет
              </Typography>
              <Typography variant="body2" mb={1.5}>
                Попробуйте сбросить фильтры, чтобы увидеть все правила рубрики.
              </Typography>
              <Button
                size="small"
                variant="outlined"
                onClick={() => {
                  setSeverityFilter('all');
                  setOnlyFailed(false);
                }}
              >
                Сбросить фильтры
              </Button>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small" aria-label="Таблица результатов проверки правил">
                <TableHead>
                  <TableRow>
                    <TableCell>Статус</TableCell>
                    <TableCell>Правило</TableCell>
                    <TableCell>Важность</TableCell>
                    <TableCell align="right">Вес</TableCell>
                    <TableCell align="right">Действие</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredFindings.map((finding) => (
                    <TableRow key={finding.rule} hover>
                      <TableCell>
                        <Chip
                          size="small"
                          icon={
                            finding.ok ? (
                              <CheckCircleOutlineIcon fontSize="small" />
                            ) : (
                              <ErrorOutlineIcon fontSize="small" />
                            )
                          }
                          label={finding.ok ? 'OK' : 'FAIL'}
                          color={finding.ok ? 'success' : 'error'}
                          variant={finding.ok ? 'outlined' : 'filled'}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600} color="text.primary">
                          {finding.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {finding.detail}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={finding.severity}
                          color={
                            finding.severity === 'blocker'
                              ? 'error'
                              : finding.severity === 'major'
                                ? 'warning'
                                : 'default'
                          }
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right">{finding.weight}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="text"
                          startIcon={<InfoOutlinedIcon fontSize="small" />}
                          onClick={() => onSelectFinding(finding)}
                          aria-label={`Детали правила ${finding.rule}`}
                        >
                          Детали
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};
