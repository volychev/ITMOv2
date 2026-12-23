import React from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { AuditRecord } from '../api/types';

export interface AuditHistoryPanelProps {
  audits: AuditRecord[];
  activeAuditId: string | null;
  onSelectAudit: (record: AuditRecord) => void;
  onClearHistory: () => void;
}

export const AuditHistoryPanel: React.FC<AuditHistoryPanelProps> = ({
  audits,
  activeAuditId,
  onSelectAudit,
  onClearHistory,
}) => {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="h6" component="h2">
            История запусков ({audits.length})
          </Typography>
          {audits.length > 0 && (
            <Button
              size="small"
              color="inherit"
              startIcon={<DeleteOutlineIcon fontSize="small" />}
              onClick={onClearHistory}
            >
              Очистить
            </Button>
          )}
        </Stack>

        {audits.length === 0 ? (
          <Box py={2} data-testid="empty-history-state">
            <Typography variant="body2">
              История пуста. Запустите первый аудит, чтобы увидеть результаты здесь.
            </Typography>
          </Box>
        ) : (
          <List disablePadding dense aria-label="Список прошлых аудитов">
            {audits.map((item) => (
              <ListItemButton
                key={item.id}
                selected={item.id === activeAuditId}
                onClick={() => onSelectAudit(item)}
                sx={{
                  border: '1px solid',
                  borderColor: item.id === activeAuditId ? 'primary.light' : 'divider',
                  borderRadius: 2,
                  mb: 1,
                }}
              >
                <ListItemText
                  primary={item.target}
                  secondary={`${item.score}/${item.max_score} · ${item.spec}`}
                  primaryTypographyProps={{ noWrap: true, fontWeight: 600, fontSize: '0.88rem' }}
                />
                <Chip
                  size="small"
                  label={item.verdict}
                  color={
                    item.verdict === 'PASS'
                      ? 'success'
                      : item.verdict === 'BLOCKER'
                        ? 'error'
                        : 'warning'
                  }
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
};
