import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from 'antd';
import CampaignEditor from '../src/pages/CampaignEditor';
import { get, patch, post, request } from '../src/api';

vi.mock('../src/components/TemplateEditor', () => ({ default: () => null }));
vi.mock('../src/api', () => ({
  get: vi.fn(), patch: vi.fn(), post: vi.fn(), request: vi.fn(), allPages: async () => [],
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('previews and prepares additional addresses without a saved list, rejecting invalid input', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => style(element));
  let campaign = { id: 8, name: 'Письмо', status: 'draft', category: 'general', revision: 1,
    company_id: 1, list_ids: [], additional_emails: ['old@example.com'] };
  get.mockImplementation(async path => path === 'campaigns/8' ? { campaign } : { data: [] });
  patch.mockImplementation(async (_, data) => (campaign = { ...campaign, ...data, revision: 2 }));
  request.mockResolvedValue({ unique: 2, general: 2, seminar: 2 });
  post.mockResolvedValue({});
  render(<App><MemoryRouter initialEntries={['/?tab=recipients']}>
    <CampaignEditor id={8} company={{ id: 1 }} session={{ user: {}, attachment_limit_bytes: 0 }}
      permissions={{ edit: true }} onDirty={() => {}}/>
  </MemoryRouter></App>);
  const field = await screen.findByDisplayValue('old@example.com');
  const prepare = screen.getByText('Сохранить и подготовить аудиторию').closest('button');
  const enter = value => fireEvent.change(field, { target: { value } });
  enter('');
  expect(prepare.disabled).toBe(true);
  enter('ok@example.com, bad');
  expect(prepare.disabled).toBe(true);
  expect(await screen.findByText(/Проверьте адреса/)).toBeTruthy();
  enter('One@example.com, one@example.com;\ntwo@example.org');
  const recipients = { list_ids: [], additional_emails: ['one@example.com', 'two@example.org'] };
  await waitFor(() => expect(request).toHaveBeenCalledWith('lists/preview', expect.objectContaining({
    data: { company_id: 1, ...recipients },
  })), { timeout: 3500 });
  expect(prepare.disabled).toBe(false);
  fireEvent.click(prepare);
  await waitFor(() => expect(post).toHaveBeenCalledWith('campaigns/8/prepare', { revision: 2 }));
  expect(patch).toHaveBeenCalledWith('campaigns/8', expect.objectContaining(recipients));
  expect(field.value).toBe('one@example.com\ntwo@example.org');
}, 15000);
