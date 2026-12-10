import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { handleApiRequest } from './netlify/functions/_lib/router';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Thin local development adapter for AI Studio preview (port 3000).
 * Shares the exact backend router with Netlify Functions without duplicating business logic.
 */
async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Sanitized JSON parse error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(400).json({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
      return;
    }
    next(err);
  });

  app.use('/api', async (req, res) => {
    const query: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(req.query)) {
      query[key] = Array.isArray(value) ? String(value[0]) : value ? String(value) : undefined;
    }

    const headers: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      headers[key] = Array.isArray(value) ? value.join('; ') : value;
    }

    const result = await handleApiRequest({
      method: req.method,
      path: req.originalUrl,
      query,
      headers,
      body: req.body,
      clientAddress: req.socket.remoteAddress || undefined,
    });

    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
    if (result.setCookies && result.setCookies.length > 0) {
      res.setHeader('Set-Cookie', result.setCookies);
    }
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Nura Metrics dev server listening on http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Nura Metrics server:', error);
  process.exit(1);
});
