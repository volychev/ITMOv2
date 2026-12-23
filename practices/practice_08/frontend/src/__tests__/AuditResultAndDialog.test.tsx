import React, { useState } from 'react';
import { ThemeProvider } from '@mui/material';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { AuditFinding } from '../api/types';
import { AuditResultCard } from '../components/AuditResultCard';
import { FindingDetailDialog } from '../components/FindingDetailDialog';
import { rubricaTheme } from '../theme';
import { MOCK_AUDIT_MIXED } from './fixtures';

const ResultWithDialog: React.FC = () => {
  const [selected, setSelected] = useState<AuditFinding | null>(null);
  return (
    <ThemeProvider theme={rubricaTheme}>
      <AuditResultCard record={MOCK_AUDIT_MIXED} onSelectFinding={setSelected} />
      <FindingDetailDialog finding={selected} onClose={() => setSelected(null)} />
    </ThemeProvider>
  );
};

describe('AuditResultCard & FindingDetailDialog — фильтрация, пустое состояние и диалоги', () => {
  it('отображает вердикт, AI-рецензию n8n, фильтрует находки и показывает пустое состояние фильтра', async () => {
    const user = userEvent.setup();
    render(<ResultWithDialog />);

    expect(screen.getByTestId('verdict-chip')).toHaveTextContent('FAIL · 3 / 5');
    expect(screen.getByTestId('ai-review-box')).toHaveTextContent(/не хватает файла Makefile/i);
    expect(screen.getByText(/Находки \(2 из 2\)/i)).toBeInTheDocument();

    // Включаем "Только провалы" — остаётся только 1 проваленное правило
    await user.click(screen.getByRole('checkbox', { name: /Только провалы/i }));
    expect(screen.getByText(/Находки \(1 из 2\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/Интерактивный макет прототипа на месте/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Makefile с командами запуска/i)).toBeInTheDocument();

    // Фильтр по severity = minor при включённом "Только провалы" -> пустое состояние
    await user.click(screen.getByRole('combobox', { name: /Важность/i }));
    await user.click(screen.getByRole('option', { name: 'minor' }));
    expect(screen.getByTestId('empty-findings-state')).toBeInTheDocument();

    // Сброс фильтров возвращает все находки
    await user.click(screen.getByRole('button', { name: /Сбросить фильтры/i }));
    expect(screen.getByText(/Находки \(2 из 2\)/i)).toBeInTheDocument();
  });

  it('открывает диалог деталей правила и закрывает его кнопкой и клавишей Escape', async () => {
    const user = userEvent.setup();
    render(<ResultWithDialog />);

    // Открытие диалога
    await user.click(screen.getByRole('button', { name: /Детали правила makefile_present/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText(/Детали правила: makefile_present/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/файл Makefile не найден/i)).toBeInTheDocument();

    // Закрытие кнопкой
    await user.click(screen.getByRole('button', { name: /Закрыть/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Повторное открытие и закрытие по Escape (доступность с клавиатуры)
    await user.click(screen.getByRole('button', { name: /Детали правила mockup_present/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
