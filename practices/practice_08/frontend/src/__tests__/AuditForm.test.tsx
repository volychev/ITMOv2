import React, { useState } from 'react';
import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { RunAuditRequest } from '../api/types';
import { AuditForm } from '../components/AuditForm';
import { rubricaTheme } from '../theme';
import { MOCK_PRESETS } from './fixtures';

interface HarnessProps {
  initialTarget?: string;
  initialYaml?: string;
  onSubmit: (req: RunAuditRequest) => Promise<void>;
}

const FormHarness: React.FC<HarnessProps> = ({
  initialTarget = 'practices/practice_04/rubrica',
  initialYaml = MOCK_PRESETS[0].yaml,
  onSubmit,
}) => {
  const [presetId, setPresetId] = useState(MOCK_PRESETS[0].id);
  const [target, setTarget] = useState(initialTarget);
  const [yaml, setYaml] = useState(initialYaml);
  const [withAi, setWithAi] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (req: RunAuditRequest) => {
    setSubmitting(true);
    try {
      await onSubmit(req);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ThemeProvider theme={rubricaTheme}>
      <AuditForm
        presets={MOCK_PRESETS}
        selectedPresetId={presetId}
        target={target}
        yamlContent={yaml}
        withAiReview={withAi}
        isSubmitting={submitting}
        onPresetChange={(id) => {
          setPresetId(id);
          const found = MOCK_PRESETS.find((p) => p.id === id);
          if (found) {
            setTarget(found.defaultTarget);
            setYaml(found.yaml);
          }
        }}
        onTargetChange={setTarget}
        onYamlChange={setYaml}
        onWithAiReviewChange={setWithAi}
        onSubmit={handleSubmit}
      />
    </ThemeProvider>
  );
};

describe('AuditForm — компоненты, валидация и защита от повторной отправки', () => {
  it('отображает все подписанные поля, переключатель n8n и обновляет данные при смене пресета', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<FormHarness onSubmit={onSubmit} />);

    expect(screen.getByLabelText(/Путь к папке сдачи/i)).toHaveValue('practices/practice_04/rubrica');
    expect(screen.getByLabelText(/YAML-рубрика/i)).toBeInTheDocument();
    const aiSwitch = screen.getByRole('checkbox', { name: /AI-рецензию через n8n/i });
    expect(aiSwitch).toBeChecked();

    await user.click(aiSwitch);
    expect(aiSwitch).not.toBeChecked();

    // Выбор второго пресета в MUI Select
    await user.click(screen.getByRole('combobox', { name: /Пресет рубрики/i }));
    await user.click(screen.getByRole('option', { name: /Практика 8 — Rubrica Studio/i }));
    expect(screen.getByLabelText(/Путь к папке сдачи/i)).toHaveValue('practices/practice_08');
  });

  it('валидирует обязательные поля и некорректный ввод (пустой путь, пробелы, корень /, невалидный YAML)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<FormHarness initialTarget="" initialYaml="" onSubmit={onSubmit} />);

    const submitBtn = screen.getByRole('button', { name: /Запустить аудит/i });

    // 1. Пустые обязательные поля
    await user.click(submitBtn);
    expect(screen.getByText(/Укажите путь к папке сдачи/i)).toBeInTheDocument();
    expect(screen.getByText(/YAML-рубрика обязательна/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // 2. Путь с пробелами (правило rubrica Фича A)
    const pathInput = screen.getByLabelText(/Путь к папке сдачи/i);
    await user.type(pathInput, 'folder with spaces');
    await user.click(submitBtn);
    expect(screen.getByText(/Путь не должен содержать пробелы/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // 3. Корневой путь /
    await user.clear(pathInput);
    await user.type(pathInput, '/');
    await user.click(submitBtn);
    expect(screen.getByText(/Нельзя аудировать корень файловой системы/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // 4. YAML без секции rules:
    await user.clear(pathInput);
    await user.type(pathInput, 'practices/practice_08');
    const yamlInput = screen.getByLabelText(/YAML-рубрика/i);
    await user.type(yamlInput, 'id: broken_yaml');
    await user.click(submitBtn);
    expect(screen.getByText(/должна содержать секцию "rules:"/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('исключает повторную отправку при двойном клике и повторном Enter во время ожидания', async () => {
    const user = userEvent.setup();
    let resolvePending!: () => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePending = resolve;
        }),
    );

    render(<FormHarness onSubmit={onSubmit} />);
    const submitBtn = screen.getByRole('button', { name: /Запустить аудит/i });
    const pathInput = screen.getByLabelText(/Путь к папке сдачи/i);

    // Двойной клик + попытка отправить через Enter во время pending
    await user.dblClick(submitBtn);
    await user.type(pathInput, '{enter}');

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Выполняется аудит/i })).toBeDisabled();

    // После завершения запроса форма снова разблокирована
    resolvePending();
    await screen.findByRole('button', { name: /Запустить аудит/i });
    expect(screen.getByRole('button', { name: /Запустить аудит/i })).toBeEnabled();
  });
});
