import { fireEvent, render, waitFor } from '@solidjs/testing-library';
import {
  captureArtifact,
  expectNoDiagnostics,
  expectRerunBudget,
} from '@solidjs/diagnostics';
import { flush } from 'solid-js';
import { afterEach, expect, test, vi } from 'vitest';

import App from './App';

afterEach(() => vi.unstubAllGlobals());

test('recover the same month after losing a reply', async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('connection closed'))
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
    .mockResolvedValueOnce(Response.json({ rows: 100000 }));
  vi.stubGlobal('fetch', send);
  const { getByRole, getByLabelText, queryByRole } = render(() => <App />);
  async function check(message: string) {
    expect(queryByRole('link')).toBeNull();
    fireEvent.click(getByRole('button'));
    await waitFor(() => expect(getByRole('status')).toHaveTextContent(message));
  }

  await check('retry the same month');
  const { artifact } = await captureArtifact(() => check('is pending'), {
    scenario: 'export-retry',
  });
  expectNoDiagnostics(artifact);
  // The controls and status each update once on submit and once on reply.
  expectRerunBudget(artifact, 4);

  await check('is ready');
  expect(getByRole('link')).toHaveAttribute('href', '/export?month=2026-11');
  expect(send).toHaveBeenCalledTimes(3);
  for (const args of send.mock.calls) {
    expect(args).toEqual(['/export?month=2026-11', { method: 'POST' }]);
  }

  fireEvent.input(getByLabelText('Report month'), {
    target: { value: '2026-12' },
  });
  flush();
  expect(queryByRole('link')).toBeNull();
});
