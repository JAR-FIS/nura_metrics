import type { Context } from '@netlify/functions';
import { handleApiRequest } from './_lib/router';

/**
 * Netlify Functions entry point for /api/* routes.
 * Delegates all request handling to the shared router so zero business logic is duplicated.
 */
export default async function handler(request: Request, context: Context): Promise<Response> {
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
    if (contentType.toLowerCase().includes('application/json')) {
      const rawText = await request.text();
      if (rawText.trim().length > 0) {
        try {
          body = JSON.parse(rawText);
        } catch {
          return new Response(
            JSON.stringify({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }),
            {
              status: 400,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff',
              },
            },
          );
        }
      }
    }
  }

  const result = await handleApiRequest({
    method: request.method,
    path: url.pathname,
    query,
    headers,
    body,
    clientAddress: context?.ip || undefined,
  });

  const responseHeaders = new Headers(result.headers);
  if (result.setCookies) {
    for (const cookie of result.setCookies) {
      responseHeaders.append('Set-Cookie', cookie);
    }
  }

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: responseHeaders,
  });
}
