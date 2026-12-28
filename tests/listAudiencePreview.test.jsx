import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Form } from 'antd';
import { request } from '../src/api';
import ListAudiencePreview, { CampaignAudiencePreview } from '../src/components/ListAudiencePreview';

vi.mock('../src/api', () => ({ request: vi.fn() }));

let form;
function Host() {
  const [instance] = Form.useForm();
  form = instance;
  return <Form form={instance} initialValues={{
    sources: ['contact', 'organization', 'legacy'], legacy_manager_ids: ['8'],
  }}>
    <ListAudiencePreview form={instance} companyId={1} listId={5}/>
  </Form>;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  request.mockReset();
});

const advance = () => act(async () => { await vi.advanceTimersByTimeAsync(700); });
const change = values => act(() => form.setFieldsValue(values));

it('counts all selected lists together and marks the active campaign category', async () => {
  request.mockResolvedValue({ unique: 101, general: 32, seminar: 70 });
  const preview = (ids, category = 'general') =>
    <CampaignAudiencePreview companyId={9} listIds={ids} category={category}/>;
  const { rerender } = render(preview([]));
  await advance();
  expect(request).not.toHaveBeenCalled();
  rerender(preview([5]));
  rerender(preview([5, 2]));
  await advance();
  expect(request).toHaveBeenCalledWith('lists/preview', expect.objectContaining({
    method: 'POST', data: { company_id: 9, list_ids: [2, 5] },
  }));
  expect(screen.getByText('32').parentElement.textContent).toContain('К отправке');
  rerender(preview([2, 5], 'seminar'));
  await advance();
  expect(screen.getByText('70').parentElement.textContent).toContain('К отправке');
  expect(screen.getByText('32').parentElement.textContent).not.toContain('К отправке');
  expect(request).toHaveBeenCalledTimes(1);
  rerender(preview([5]));
  expect(screen.queryByText('101')).toBeNull();
  await advance();
  expect(request).toHaveBeenCalledTimes(2);
  rerender(preview([]));
  expect(screen.queryByText('Предварительный подсчёт')).toBeNull();
});

it('debounces filter changes, ignores the list name and discards obsolete responses', async () => {
  let finish;
  request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValue({ unique: 101, general: 32, seminar: 70 });
  render(<Host/>);
  change({ region_ids: [1] });
  change({ region_ids: ['2', '3'] });
  expect(request).not.toHaveBeenCalled();
  await advance();
  expect(request).toHaveBeenCalledTimes(1);
  const [path, { signal, data }] = request.mock.calls[0];
  expect(path).toBe('lists/preview');
  expect(data).toEqual({ company_id: 1, list_id: 5, filters: {
    sources: ['contact', 'organization', 'legacy'], region_ids: [2, 3], legacy_manager_ids: [8],
  } });
  change({ sources: ['contact'] });
  expect(signal.aborted).toBe(true);
  await advance();
  await act(async () => { finish({ unique: 999, general: 999, seminar: 999 }); });
  for (const value of ['101', '32', '70']) expect(screen.getByText(value)).toBeTruthy();
  expect(screen.queryByText('999')).toBeNull();
  change({ name: 'Новогоднее письмо' });
  await advance();
  expect(request).toHaveBeenCalledTimes(2);
  change({ sources: [] });
  await advance();
  expect(screen.getByText('Выберите хотя бы один источник.')).toBeTruthy();
  expect(screen.queryByText('101')).toBeNull();
  expect(request).toHaveBeenCalledTimes(2);
});

it('allows retry and displays zero rather than an error after a successful count', async () => {
  request.mockRejectedValueOnce(new Error('Ошибка сети')).mockResolvedValue({ unique: 0, general: 0, seminar: 0 });
  render(<Host/>);
  await advance();
  expect(screen.getByText('Ошибка сети')).toBeTruthy();
  fireEvent.click(screen.getByText('Повторить'));
  await advance();
  expect(screen.getAllByText('0')).toHaveLength(3);
});
