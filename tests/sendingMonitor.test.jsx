import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import SendingMonitor from '../src/components/SendingMonitor';
import { patch } from '../src/api';

vi.mock('../src/api', () => ({ patch: vi.fn() }));
const monitor = {
  version_id: 9, status: 'running', window_seconds: 300, accepted: 252, avg_ms: 310,
  actual_per_minute: 50.4, errors: 0, remaining: 601, estimated_finish: '2026-12-29T01:15:00Z',
  connection: { id: 4, name: 'Общее', enabled: true, per_minute: 60 },
};
const refresh = vi.fn();
const view = (data = monitor, canManage = true) =>
  <SendingMonitor id={7} monitor={data} retries={3} canManage={canManage} onRefresh={refresh}/>;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => style(element));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  patch.mockReset();
  refresh.mockReset();
});

it('shows live campaign metrics in Moscow time without edit rights and distinguishes no data', () => {
  const { rerender } = render(view(monitor, false));
  expect(screen.queryByText('Изменить лимит')).toBeNull();
  for (const text of ['Есть успешные передачи', '310 мс', '50,4', '601', '3', /04:15/]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  rerender(view({ ...monitor, accepted: 0, status: 'paused', avg_ms: null, estimated_finish: null }));
  expect(screen.getByText('Приостановлена')).toBeTruthy();
  expect(screen.queryByText(/04:15/)).toBeNull();
  expect(screen.getAllByText('—')).toHaveLength(2);
});

it('keeps the original rate when polling races a limit edit and refreshes on conflict', async () => {
  patch.mockRejectedValueOnce({ status: 409 });
  const { rerender } = render(view());
  fireEvent.click(screen.getByText('Изменить лимит'));
  const dialog = within(await screen.findByRole('dialog'));
  const submit = dialog.getByText('Сохранить').closest('button');
  expect(submit.disabled).toBe(true);
  fireEvent.change(dialog.getByRole('spinbutton'), { target: { value: '30' } });
  rerender(view({ ...monitor, connection: { ...monitor.connection, per_minute: 15 } }));
  fireEvent.click(submit);
  await dialog.findByText(/уже изменились/);
  expect(patch).toHaveBeenCalledWith('campaigns/7/smtp-limit',
    { version_id: 9, expected_per_minute: 60, per_minute: 30 });
  expect(submit.disabled).toBe(true);
  fireEvent.click(dialog.getByText('Отмена'));
  expect(refresh).toHaveBeenCalledOnce();
});

it('explains the shared interval and refreshes after saving a new limit', async () => {
  patch.mockResolvedValue({ per_minute: 45 });
  render(view());
  fireEvent.click(screen.getByText('Изменить лимит'));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText(/все рассылки и тестовые письма/)).toBeTruthy();
  fireEvent.change(dialog.getByRole('spinbutton'), { target: { value: '45' } });
  expect(dialog.getByText(/30 писем\/мин/)).toBeTruthy();
  fireEvent.click(dialog.getByText('Сохранить'));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
});
