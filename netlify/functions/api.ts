import type { Context } from '@netlify/functions';
import { handleApiRequest } from './_lib/router';

/**
 * Netlify Functions entry point for /api/* routes.
 * Delegates all request handling to the shared router so zero business logic is duplicated.
 */
export default async function handler(request: Request, _context: Context): Promise<Response> {
  const url = new URL(request.url);
  const query: Record<string, string | undefined> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });

  const headers: Record<string, string | undefined> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  let body: unknown = undefined;
  if (!['GET', 'HEAD'].includes(request.method.toUpperCase())) {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON request body' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    }
  }

  const result = await handleApiRequest({
    method: request.method,
    path: url.pathname,
    query,
    headers,
    body,
  });

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: result.headers,
  });
}
