import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Results from '../src/pages/Results';
import { get } from '../src/api';

vi.mock('../src/api', () => ({ get: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('groups thousands with spaces in totals, paired counters and engagement', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => style(element));
  get.mockImplementation(async path => path.endsWith('/statistics') ? {
    sending: { submitted: 39520, pending: 998, retry_wait: 91, failed: 1001, unknown: 1234 },
    delivery: { delivered: 35000, bounced: 2000 }, unsubscribes: 12345,
    tracking: [{ type: 'open', total: 4821, unique_recipients: 3870 }],
    links: [{ link_id: 1, total: 3421, unique_recipients: 2310 }],
  } : { data: [], total: 0 });
  render(<Results id={4} version={{ recipient_count: 40611 }}/>);
  await screen.findByText('39 520');
  for (const value of ['40 611', '1 089', '1 001 / 1 234', '35 000 / 2 000', '12 345', '4 821', '3 870', '3 421', '2 310']) {
    expect(screen.getByText(value)).toBeTruthy();
  }
}, 15000);

it('resets the page on size change and remembers the recipient page size after remount', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  const storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  });
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => style(element));
  const rows = Array.from({ length: 12 }, (_, id) => ({ id, email: `user${id}@example.org` }));
  get.mockImplementation(async (path, { page, per_page }) => {
    if (path.endsWith('/statistics')) return { sending: {}, delivery: {}, unsubscribes: 1 };
    if (!path.endsWith('/results')) return { data: [] };
    return { data: rows.slice((page - 1) * per_page, page * per_page), total: rows.length, current_page: page, per_page };
  });
  const { unmount } = render(<Results id={4} version={{ recipient_count: 12 }}/>);
  await screen.findByText('user9@example.org');
  expect(screen.queryByText('user10@example.org')).toBeNull();
  fireEvent.click(screen.getByTitle('2'));
  await screen.findByText('user11@example.org');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Строк на странице' }));
  fireEvent.click(await screen.findByText('20 строк'));
  await screen.findByText('user0@example.org');
  expect(screen.getAllByText(/@example.org$/)).toHaveLength(12);
  expect(screen.getByRole('combobox', { name: 'Строк на странице' })).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Отписки · показать адресатов'));
  await waitFor(() => expect(get).toHaveBeenCalledWith('campaigns/4/results',
    expect.objectContaining({ page: 1, per_page: 20, activity: 'unsubscribe' }), expect.anything()));
  unmount();
  get.mockClear();
  render(<Results id={4} version={{ recipient_count: 12 }}/>);
  await screen.findByText('user11@example.org');
  expect(screen.getByText('20 строк')).toBeTruthy();
  expect(get).toHaveBeenCalledWith('campaigns/4/results',
    expect.objectContaining({ page: 1, per_page: 20, activity: '' }), expect.anything());
}, 15000);

it('filters activity by address and keeps repeated events, links and SMTP attempts in the history', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => style(element));
  const created_at = '2026-12-28 12:52:00';
  const url = 'https://example.org/news';
  const rows = Array.from({ length: 5 }, (_, id) => ({
    id: id + 1, email: `user${id}@example.org`, status: 'submitted', delivery_status: 'unknown',
    variables: id ? {} : { last_name: 'Иванов', first_name: 'Иван' },
    open_count: [2, 1, 1, 1, 0][id], click_count: id ? 0 : 1, unsubscribed_at: id ? null : created_at,
  }));
  get.mockImplementation(async (path, params) => {
    if (path.endsWith('/statistics')) return {
      sending: { submitted: 5 }, delivery: {}, unsubscribes: 1,
      tracking: [{ type: 'open', total: 5, unique_recipients: 4 }, { type: 'click', total: 1, unique_recipients: 1 }],
      links: [{ link_id: 7, total: 1, unique_recipients: 1, url }],
    };
    if (path.endsWith('/results')) {
      const data = params.activity === 'open' ? rows.slice(0, 4) : params.activity ? rows.slice(0, 1) : rows;
      return { data, total: data.length };
    }
    if (path.endsWith('/1/activity')) return { data: ['unsubscribe', 'click', 'open', 'open'].map((type, id) =>
      ({ type, id, created_at, url: type === 'click' ? url : null })) };
    if (path.endsWith('/1/attempts')) return { data: [{ id: 1, status: 'submitted', message_id: 'message-1' }] };
    return { data: [] };
  });
  render(<Results id={4} version={{ recipient_count: 5 }}/>);
  await screen.findByText('user4@example.org');
  const addresses = screen.getByText('Результат по адресатам');
  const links = screen.getByText('Переходы по ссылкам');
  expect(addresses.compareDocumentPosition(links) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(document.querySelector('.ant-pagination')).toBeNull();
  fireEvent.click(screen.getByLabelText('Открывшие адресаты · показать адресатов'));
  await waitFor(() => expect(screen.getAllByText(/@example.org$/)).toHaveLength(4));
  fireEvent.click(screen.getByText(url));
  await waitFor(() => expect(get).toHaveBeenCalledWith('campaigns/4/results',
    expect.objectContaining({ activity: 'click', link_id: '7', page: 1 }), expect.anything()));
  fireEvent.click(screen.getByLabelText('Отписки · показать адресатов'));
  await waitFor(() => expect(get).toHaveBeenCalledWith('campaigns/4/results',
    expect.objectContaining({ activity: 'unsubscribe', link_id: undefined }), expect.anything()));
  expect(screen.getAllByText(/@example.org$/)).toHaveLength(1);
  expect(screen.getByText('Иванов Иван')).toBeTruthy();
  fireEvent.click(screen.getByText('user0@example.org'));
  const detail = within(await screen.findByRole('dialog'));
  await detail.findByText('Отписка зарегистрирована');
  expect(detail.getAllByText('Открытие')).toHaveLength(2);
  expect(detail.getByText(url)).toBeTruthy();
  expect(detail.getByText('message-1')).toBeTruthy();
}, 20000);
