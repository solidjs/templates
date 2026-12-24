import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import type { StartMiddleware } from '@solidjs/vite-plugin';

const execute = promisify(execFile);
const maxBytes = 4 * 1024 * 1024;
const digest = (value: string | Buffer) =>
  createHash('sha256').update(value).digest('hex');

// Only ask the CLI to save or read. The separate worker runs work-next.
async function worker(...args: string[]) {
  const { stdout } = await execute(process.execPath, ['worker.mjs', ...args], {
    cwd: 'first-export',
    encoding: 'buffer',
    timeout: 10_000,
    maxBuffer: maxBytes,
  });
  return stdout;
}

const middleware: StartMiddleware = async ({ request }, next) => {
  const url = new URL(request.url);
  const session = request.headers
    .get('cookie')
    ?.match(/(?:^|; *)solid_export=([\da-f-]{36})(?:;|$)/)?.[1];

  // Establish the session before the first write. A lost POST response can
  // then be recovered by submitting the same month from the same browser.
  if (url.pathname !== '/export') {
    const page = await next();
    if (url.pathname === '/' && request.method === 'GET' && !session) {
      page.headers.set('Cache-Control', 'private, no-store');
      page.headers.append(
        'Set-Cookie',
        `solid_export=${randomUUID()}; Path=/; HttpOnly; SameSite=Strict${url.protocol === 'https:' ? '; Secure' : ''}`,
      );
    }
    return page;
  }

  const headers = { 'Cache-Control': 'private, no-store' };
  const empty = (status: number) => new Response(null, { status, headers });
  const save = request.method === 'POST';
  if (!save && request.method !== 'GET') return empty(405);
  if (!session || (save && request.headers.get('origin') !== url.origin))
    return empty(403);
  const month = url.searchParams.get('month');
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return empty(400);
  const id = digest(`${session}:${month}`);

  try {
    const receipt = await (save
      ? worker('request', id, month)
      : worker('status', id));
    const result = JSON.parse(receipt.toString());
    if (result.id !== id || result.month !== month) return empty(502);
    if (result.status === 'pending') return empty(202);
    if (result.status !== 'succeeded' || result.bytes > maxBytes)
      return empty(502);
    if (save) return Response.json({ rows: result.rows }, { headers });

    const csv = await worker('csv', id);
    if (csv.length !== result.bytes || digest(csv) !== result.sha256)
      return empty(502);
    return new Response(new Uint8Array(csv), {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="report-${month}.csv"`,
      },
    });
  } catch (error) {
    if (save) return empty(503);
    // Only the pinned worker's explicit missing-ID reply means no export.
    // A locked database or unavailable worker tells us nothing about the ID.
    if (
      error instanceof Error &&
      'stderr' in error &&
      Buffer.isBuffer(error.stderr) &&
      error.stderr.toString() ===
        `Failed: No export has the ID ${id}. Save it with request first.\n`
    )
      return empty(404);
    return new Response('Could not read the export. Retry this download.', {
      status: 503,
      headers,
    });
  }
};

export default middleware;
