import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { Hono } from 'hono';
import { generateDailyRoute } from '../shared/engine/index.ts';

const app = new Hono();

function getTodayUtcRouteId(): string {
  return new Date().toISOString().slice(0, 10);
}

app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'dilemma-express' });
});

app.get('/api/route/daily', (c) => {
  const requestedId = c.req.query('routeId');
  const routeId =
    requestedId && /^[a-zA-Z0-9_-]{3,32}$/.test(requestedId)
      ? requestedId
      : getTodayUtcRouteId();
  const route = generateDailyRoute(routeId);
  return c.json({ route });
});

serve({
  fetch: app.fetch,
  port: getServerPort(),
  createServer,
});
