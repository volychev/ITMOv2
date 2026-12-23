import { ThemeProvider } from '@mui/material';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { rubricaTheme } from '../theme';
import { MOCK_AUDIT_MIXED, MOCK_AUDIT_PASS, MOCK_PRESETS } from './fixtures';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderApp() {
  return render(
    <ThemeProvider theme={rubricaTheme}>
      <App />
    </ThemeProvider>,
  );
}

describe('App — подмена ответов сервера, все состояния и полный пользовательский сценарий', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('показывает пустое состояние при пустой истории аудитов с сервера', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/presets')) return jsonResponse({ presets: MOCK_PRESETS });
      if (url.endsWith('/api/audits')) return jsonResponse({ audits: [] });
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderApp();

    expect(await screen.findByTestId('empty-result-state')).toBeInTheDocument();
    expect(screen.getByTestId('empty-history-state')).toBeInTheDocument();
    expect(screen.getByText(/Аудит ещё не запускался/i)).toBeInTheDocument();
  });

  it('показывает ошибку сервера и позволяет успешно повторить попытку кнопкой Retry', async () => {
    const user = userEvent.setup();
    let auditAttempts = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/presets')) return jsonResponse({ presets: MOCK_PRESETS });
      if (url.endsWith('/api/audits')) return jsonResponse({ audits: [] });
      if (url.endsWith('/api/audit') && init?.method === 'POST') {
        auditAttempts += 1;
        if (auditAttempts === 1) {
          return jsonResponse({ error: 'Внутренняя ошибка сервера rubrica' }, 500);
        }
        return jsonResponse(MOCK_AUDIT_PASS, 200);
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderApp();
    await screen.findByTestId('empty-result-state');

    await user.click(screen.getByRole('button', { name: /Запустить аудит/i }));

    // Видна ошибка с кнопкой повтора
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Внутренняя ошибка сервера rubrica/i);

    // Повторная попытка восстанавливает сценарий до успеха
    await user.click(screen.getByRole('button', { name: /Повторить попытку/i }));
    expect(await screen.findByTestId('verdict-chip')).toHaveTextContent('PASS · 16 / 16');
    expect(auditAttempts).toBe(2);
  });

  it('проходит полный пользовательский сценарий от выбора пресета до результата, диалога, истории и защиты от дублей', async () => {
    const user = userEvent.setup();
    let postAuditCalls = 0;
    let resolveDelayedAudit!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/presets')) {
        return Promise.resolve(jsonResponse({ presets: MOCK_PRESETS }));
      }
      if (url.endsWith('/api/audits') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(jsonResponse({ audits: [] }));
      }
      if (url.endsWith('/api/audits') && init?.method === 'DELETE') {
        return Promise.resolve(jsonResponse({ cleared: true, audits: [] }));
      }
      if (url.endsWith('/api/audit') && init?.method === 'POST') {
        postAuditCalls += 1;
        return new Promise<Response>((resolve) => {
          resolveDelayedAudit = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderApp();
    await screen.findByTestId('empty-result-state');

    // 1. Пользователь выбирает пресет Практика 8
    await user.click(screen.getByRole('combobox', { name: /Пресет рубрики/i }));
    await user.click(screen.getByRole('option', { name: /Практика 8 — Rubrica Studio/i }));
    expect(screen.getByLabelText(/Путь к папке сдачи/i)).toHaveValue('practices/practice_08');

    // 2. Отправляет форму двойным кликом — проверяем загрузку и отсутствие дубля запроса
    const submitBtn = screen.getByRole('button', { name: /Запустить аудит/i });
    await user.dblClick(submitBtn);

    expect(screen.getByTestId('loading-state')).toBeInTheDocument();
    expect(screen.getByText(/Проверяем папку и запрашиваем n8n/i)).toBeInTheDocument();
    expect(postAuditCalls).toBe(1);

    // 3. Сервер возвращает результат с вердиктом, находками и AI-рецензией n8n
    resolveDelayedAudit(jsonResponse(MOCK_AUDIT_MIXED, 200));

    expect(await screen.findByTestId('verdict-chip')).toHaveTextContent('FAIL · 3 / 5');
    expect(screen.getByTestId('ai-review-box')).toHaveTextContent(/не хватает файла Makefile/i);

    // 4. Фильтрация "Только провалы" + открытие диалога детализации
    await user.click(screen.getByRole('checkbox', { name: /Только провалы/i }));
    await user.click(screen.getByRole('button', { name: /Детали правила makefile_present/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Закрыть/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // 5. Запись появилась в истории запусков; очистка возвращает Empty State
    expect(screen.getByText(/История запусков \(1\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Очистить/i }));
    expect(await screen.findByTestId('empty-result-state')).toBeInTheDocument();
  });

  it('при выключенном переключателе n8n показывает локальный статус загрузки без упоминания AI/n8n', async () => {
    const user = userEvent.setup();
    let resolveDelayedAudit!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/presets')) return Promise.resolve(jsonResponse({ presets: MOCK_PRESETS }));
      if (url.endsWith('/api/audits')) return Promise.resolve(jsonResponse({ audits: [] }));
      if (url.endsWith('/api/audit') && init?.method === 'POST') {
        return new Promise<Response>((resolve) => {
          resolveDelayedAudit = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderApp();
    await screen.findByTestId('empty-result-state');

    await user.click(screen.getByRole('checkbox', { name: /AI-рецензию через n8n/i }));
    await user.click(screen.getByRole('button', { name: /Запустить аудит/i }));

    expect(screen.getByTestId('loading-state')).toBeInTheDocument();
    expect(screen.getByText(/Выполняем локальный аудит папки/i)).toBeInTheDocument();
    expect(screen.queryByText(/запрашиваем n8n/i)).not.toBeInTheDocument();

    resolveDelayedAudit(jsonResponse({ ...MOCK_AUDIT_PASS, withAiReview: false, aiReview: null }, 200));
    expect(await screen.findByTestId('verdict-chip')).toHaveTextContent('PASS · 16 / 16');
  });
});
