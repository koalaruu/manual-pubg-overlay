import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { z } from 'zod';
import { MAX_TEAMS, OVERLAY_IDS, SQUAD_SIZE, type OverlayId, type Viewers } from '../shared/types.ts';
import { Engine, RuleError } from './engine.ts';
import { loadHistory, loadSnapshot, saveHistory, saveSnapshot } from './storage.ts';

const teamNo = z.number().int().min(1).max(MAX_TEAMS);
const startBody = z.object({ name: z.string().max(40).optional() }).nullish();
const teamBody = z.object({
  teamNo,
  kills: z.number().int().min(0).max(999).optional(),
  deltaKills: z.number().int().min(-99).max(99).optional(),
  aliveCount: z.number().int().min(0).max(SQUAD_SIZE).optional(),
});
const rosterBody = z
  .array(
    z.object({
      teamNo,
      name: z.string().trim().min(1).max(24),
      logoUrl: z.string().regex(/^\/logos\/[\w.-]+(\?v=\d+)?$/).nullable(),
    }),
  )
  .max(MAX_TEAMS);
const eventBody = z.object({
  title: z.string().trim().min(1).max(60),
  organizer: z.string().trim().max(60),
  tagline: z.string().trim().max(40),
  leaderboardPoints: z.enum(['match', 'overall']),
  scoring: z.object({
    perKill: z.number().int().min(0).max(100),
    placement: z.array(z.number().int().min(0).max(1000)).max(MAX_TEAMS),
  }),
});
const roundParams = z.object({ round: z.coerce.number().int().min(1) });
const roundBody = z
  .array(z.object({ teamNo, placement: teamNo, kills: z.number().int().min(0).max(999) }))
  .max(MAX_TEAMS);
const importBody = z
  .array(z.object({ matchId: z.string().trim().min(1).max(45), teams: roundBody }))
  .min(1);
const overlaysBody = z.partialRecord(z.enum(OVERLAY_IDS), z.boolean());
const liveQuery = z.object({ overlay: z.enum(OVERLAY_IDS).optional() });
const logoBody = z.object({ dataUrl: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/) });

export async function buildApp(options: { dataDir: string; webDir: string }) {
  const { dataDir, webDir } = options;
  const logosDir = resolve(dataDir, 'logos');
  const imagesDir = resolve(dataDir, 'images');
  mkdirSync(logosDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });

  const app = Fastify({ bodyLimit: 2 * 1024 * 1024, forceCloseConnections: true });
  /** Open pages, with the overlay they show. Undefined for the admin panel. */
  const clients = new Map<ServerResponse, OverlayId | undefined>();
  const broadcast = (event: string, data: unknown) => {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of clients.keys()) client.write(message);
  };
  const broadcastViewers = () => {
    const viewers: Viewers = {};
    for (const overlay of clients.values()) {
      if (overlay) viewers[overlay] = (viewers[overlay] ?? 0) + 1;
    }
    broadcast('viewers', viewers);
  };

  const engine = new Engine(loadSnapshot(dataDir), (snapshot) => {
    saveSnapshot(dataDir, snapshot);
    broadcast('state', engine.getState());
  });

  // Keeps other websites open in the same browser from changing the score.
  app.addHook('onRequest', async (request, reply) => {
    const { origin, host } = request.headers;
    if (request.method === 'GET' || !origin) return;
    if (!URL.canParse(origin) || new URL(origin).host !== host) {
      return reply.code(403).send({ error: 'Permintaan dari situs lain ditolak.' });
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof RuleError) return reply.code(409).send({ error: error.message });
    if (error instanceof z.ZodError) {
      return reply.code(400).send({ error: `Data tidak valid: ${z.prettifyError(error)}` });
    }
    const { statusCode = 500, message } = error as { statusCode?: number; message: string };
    if (statusCode >= 500) console.error(error);
    return reply.code(statusCode).send({ error: message });
  });

  app.get('/api/state', async () => engine.getState());

  app.get('/api/live', (request, reply) => {
    const { overlay } = liveQuery.parse(request.query);
    reply.hijack();
    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      connection: 'keep-alive',
    });
    reply.raw.write(`event: state\ndata: ${JSON.stringify(engine.getState())}\n\n`);
    clients.set(reply.raw, overlay);
    broadcastViewers();
    request.raw.on('close', () => {
      clients.delete(reply.raw);
      broadcastViewers();
    });
  });
  const heartbeat = setInterval(() => {
    for (const client of clients.keys()) client.write(': ping\n\n');
  }, 20_000).unref();
  app.addHook('preClose', async () => {
    clearInterval(heartbeat);
    for (const client of clients.keys()) client.end();
  });

  app.post('/api/match/start', async (request) => {
    engine.startMatch(startBody.parse(request.body)?.name);
    return engine.getState();
  });
  app.post('/api/match/end', async () => {
    engine.endMatch();
    return engine.getState();
  });
  app.post('/api/match/reset', async () => {
    engine.resetMatch();
    return engine.getState();
  });
  app.post('/api/match/team', async (request) => {
    engine.updateTeam(teamBody.parse(request.body));
    return engine.getState();
  });
  app.post('/api/match/undo', async () => {
    engine.undo();
    return engine.getState();
  });

  app.put('/api/roster', async (request) => {
    engine.setRoster(rosterBody.parse(request.body));
    return engine.getState();
  });
  app.put('/api/logos/:teamNo', async (request) => {
    const params = z.object({ teamNo: z.coerce.number().pipe(teamNo) }).parse(request.params);
    const png = Buffer.from(logoBody.parse(request.body).dataUrl.split(',')[1]!, 'base64');
    // A new name each time, so replacing a slot's logo never changes another team's.
    const file = `tim-${params.teamNo}-${Date.now()}.png`;
    writeFileSync(join(logosDir, file), png);
    return { logoUrl: `/logos/${file}` };
  });

  app.put('/api/event', async (request) => {
    engine.setEvent(eventBody.parse(request.body));
    return engine.getState();
  });
  app.post('/api/event/new', async () => {
    // Saved to history first: if that fails, the event is not cleared.
    const finished = engine.archive();
    if (finished) saveHistory(dataDir, [finished, ...loadHistory(dataDir)]);
    engine.newEvent();
    return engine.getState();
  });
  app.delete('/api/rounds/:round', async (request) => {
    engine.deleteRound(roundParams.parse(request.params).round - 1);
    return engine.getState();
  });
  app.put('/api/rounds/:round', async (request) => {
    engine.editRound(roundParams.parse(request.params).round - 1, roundBody.parse(request.body));
    return engine.getState();
  });

  app.post('/api/rounds/import', async (request) => {
    engine.importRounds(importBody.parse(request.body));
    return engine.getState();
  });

  app.get('/api/history', async () => loadHistory(dataDir));
  app.delete('/api/history/:id', async (request) => {
    const { id } = z.object({ id: z.string() }).parse(request.params);
    const history = loadHistory(dataDir).filter((event) => event.id !== id);
    saveHistory(dataDir, history);
    return history;
  });

  app.put('/api/overlays', async (request) => {
    engine.setOverlays(overlaysBody.parse(request.body));
    return engine.getState();
  });
  app.post('/api/overlays/elimination/test', async () => {
    broadcast('test-elimination', {});
    return { ok: true };
  });

  await app.register(fastifyStatic, { root: logosDir, prefix: '/logos/' });
  await app.register(fastifyStatic, { root: imagesDir, prefix: '/images/', decorateReply: false });
  if (existsSync(webDir)) {
    await app.register(fastifyStatic, { root: resolve(webDir, 'assets'), prefix: '/assets/', decorateReply: false });
    const page = (_request: unknown, reply: { sendFile(name: string, root: string): unknown }) =>
      reply.sendFile('index.html', resolve(webDir));
    app.get('/', async (_request, reply) => reply.redirect('/admin'));
    app.get('/admin', page);
    app.get('/overlay/:id', page);
  }
  return app;
}
