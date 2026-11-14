import { serve } from '@hono/node-server';
import { telemetry } from '@devvit/analytics/server/reddit';
import type {
  TelemetryJourneyEndRequest,
  TelemetryJourneyInteractionRequest,
  TelemetryJourneyProgressRequest,
} from '@devvit/analytics/shared/reddit';
import { context, createServer, getServerPort, reddit, redis } from '@devvit/web/server';
import { Hono } from 'hono';
import {
  generateDailyRoute,
  type DailySummaryResponse,
  type HiveMindStopStat,
  type LeaderboardEntry,
  type PostCommentRequest,
  type PostCommentResponse,
  type SubmitRunRequest,
  type SubmitRunResponse,
} from '../shared/engine/index.ts';

const app = new Hono();

function sanitizeRouteId(raw?: string | null): string {
  if (raw && /^[a-zA-Z0-9_-]{3,32}$/.test(raw)) {
    return raw;
  }
  return getTodayUtcRouteId();
}

function getTodayUtcRouteId(): string {
  return new Date().toISOString().slice(0, 10);
}

function getPreviousUtcDateId(dateId: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateId)) return null;
  const parsed = new Date(`${dateId}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCDate(parsed.getUTCDate() - 1);
  return parsed.toISOString().slice(0, 10);
}

function parseIntSafe(raw: string | undefined): number {
  const n = Number(raw ?? '0');
  return Number.isFinite(n) ? n : 0;
}

async function buildDailySummary(
  routeId: string,
  username: string | null,
): Promise<DailySummaryResponse> {
  const totals = await redis.hGetAll(`route:${routeId}:totals`);
  const totalRuns = parseIntSafe(totals.runs);
  const victories = parseIntSafe(totals.victories);
  const survivalRate = totalRuns > 0 ? Math.round((victories / totalRuns) * 100) : 0;

  const perStop: HiveMindStopStat[] = [];
  for (let stopNumber = 1; stopNumber <= 6; stopNumber++) {
    const stats = await redis.hGetAll(`route:${routeId}:stop:${stopNumber}:stats`);
    const boarded = parseIntSafe(stats.boarded);
    const left = parseIntSafe(stats.left);
    const timeout = parseIntSafe(stats.timeout);
    const total = boarded + left + timeout;
    const boardedPct = total > 0 ? Math.round((boarded / total) * 100) : 0;
    const leftPct = total > 0 ? 100 - boardedPct : 0;
    perStop.push({ stopNumber, total, boardedPct, leftPct });
  }

  const rawLeaderboard = await redis.zRange(`lb:${routeId}`, 0, 4, {
    by: 'rank',
    reverse: true,
  });
  const leaderboard: LeaderboardEntry[] = rawLeaderboard.map((item) => ({
    username: item.member,
    score: Math.round(item.score),
  }));

  let streak = 0;
  let alreadyPlayedOfficial = false;
  let myBestScore: number | null = null;

  if (username) {
    const [streakRaw, dailyRecord] = await Promise.all([
      redis.get(`user:${username}:streak`),
      redis.hGetAll(`user:${username}:daily:${routeId}`),
    ]);
    streak = parseIntSafe(streakRaw);
    if (dailyRecord.score !== undefined) {
      alreadyPlayedOfficial = true;
      myBestScore = parseIntSafe(dailyRecord.score);
    }
  }

  return {
    routeId,
    totalRuns,
    victories,
    survivalRate,
    streak,
    alreadyPlayedOfficial,
    myBestScore,
    perStop,
    leaderboard,
    username,
  };
}

function selectMilestoneFlair(
  payload: SubmitRunRequest,
  streak: number,
): { text: string; backgroundColor: string; textColor: 'light' | 'dark' } | null {
  if (streak >= 7) {
    return { text: '🚂 7-Day Conductor', backgroundColor: '#f59e0b', textColor: 'dark' };
  }
  if (payload.outcomeStatus === 'VICTORY' && payload.cured) {
    return { text: '💉 Saved the Cure', backgroundColor: '#0284c7', textColor: 'light' };
  }
  if (payload.outcomeStatus === 'VICTORY' && payload.seatsUsed === 0) {
    return { text: '👻 Ghost Train Conductor', backgroundColor: '#334155', textColor: 'light' };
  }
  if (payload.outcomeStatus === 'VICTORY' && payload.tier === 'S') {
    return { text: '⭐ Citadel Ace', backgroundColor: '#e11d48', textColor: 'light' };
  }
  return null;
}

app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'dilemma-express' });
});

app.get('/api/route/daily', (c) => {
  const routeId = sanitizeRouteId(c.req.query('routeId'));
  const route = generateDailyRoute(routeId);
  return c.json({ route });
});

app.get('/api/daily/summary', async (c) => {
  const routeId = sanitizeRouteId(c.req.query('routeId'));
  let username: string | null = null;
  try {
    username = (await reddit.getCurrentUsername()) ?? null;
  } catch {
    username = null;
  }

  try {
    const summary = await buildDailySummary(routeId, username);
    return c.json(summary);
  } catch {
    const empty: DailySummaryResponse = {
      routeId,
      totalRuns: 0,
      victories: 0,
      survivalRate: 0,
      streak: 0,
      alreadyPlayedOfficial: false,
      myBestScore: null,
      perStop: [],
      leaderboard: [],
      username,
    };
    return c.json(empty);
  }
});

app.post('/api/run/submit', async (c) => {
  const payload = (await c.req.json()) as SubmitRunRequest;
  const routeId = sanitizeRouteId(payload.routeId);
  const todayId = getTodayUtcRouteId();

  let username: string | null = null;
  try {
    username = (await reddit.getCurrentUsername()) ?? null;
  } catch {
    username = null;
  }

  // Record aggregate community telemetry for every completed run
  await redis.hIncrBy(`route:${routeId}:totals`, 'runs', 1);
  if (payload.outcomeStatus === 'VICTORY') {
    await redis.hIncrBy(`route:${routeId}:totals`, 'victories', 1);
  }

  for (const decision of payload.decisions) {
    const field =
      decision.choice === 'BOARD'
        ? 'boarded'
        : decision.choice === 'LEAVE'
          ? 'left'
          : 'timeout';
    await redis.hIncrBy(`route:${routeId}:stop:${decision.stopNumber}:stats`, field, 1);
  }

  let acceptedOfficial = false;
  let streak = 0;
  let awardedFlair: string | null = null;

  if (username && payload.isOfficialDaily && routeId === todayId) {
    const existing = await redis.hGetAll(`user:${username}:daily:${routeId}`);
    const currentStreakRaw = await redis.get(`user:${username}:streak`);
    streak = parseIntSafe(currentStreakRaw);

    if (existing.score === undefined) {
      acceptedOfficial = true;
      await redis.hSet(`user:${username}:daily:${routeId}`, {
        score: String(Math.round(payload.score)),
        tier: payload.tier,
        seatsUsed: String(payload.seatsUsed),
      });
      await redis.zAdd(`lb:${routeId}`, {
        member: username,
        score: Math.round(payload.score),
      });

      const lastDate = await redis.get(`user:${username}:lastDate`);
      const yesterdayId = getPreviousUtcDateId(todayId);
      if (lastDate === yesterdayId) {
        streak = streak + 1;
      } else if (lastDate !== todayId) {
        streak = 1;
      }
      await redis.set(`user:${username}:streak`, String(streak));
      await redis.set(`user:${username}:lastDate`, todayId);

      const flairSpec = selectMilestoneFlair(payload, streak);
      if (flairSpec && context.subredditName) {
        try {
          await reddit.setUserFlair({
            subredditName: context.subredditName,
            username,
            text: flairSpec.text,
            backgroundColor: flairSpec.backgroundColor,
            textColor: flairSpec.textColor,
          });
          awardedFlair = flairSpec.text;
        } catch {
          awardedFlair = null;
        }
      }
    }
  }

  const summary = await buildDailySummary(routeId, username);
  const response: SubmitRunResponse = {
    acceptedOfficial,
    streak: summary.streak || streak,
    awardedFlair,
    summary,
  };
  return c.json(response);
});

app.post('/api/run/comment', async (c) => {
  const payload = (await c.req.json()) as PostCommentRequest;
  if (!context.postId) {
    const res: PostCommentResponse = { ok: false, reason: 'Missing postId context' };
    return c.json(res, 400);
  }

  const streakLine = payload.streak > 0 ? ` • Streak: ${payload.streak}d` : '';
  const text = [
    `**DILEMMA EXPRESS | Route #${payload.routeNumber}** (${payload.routeId})`,
    `Tier **${payload.tier}** • Score **${payload.score}** (${payload.rankTitle})${streakLine}`,
    `\`${payload.shareGrid}\``,
  ].join('\n\n');

  try {
    await reddit.submitComment({
      id: context.postId,
      text,
      runAs: 'USER',
    });
    const res: PostCommentResponse = { ok: true };
    return c.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to post comment';
    const res: PostCommentResponse = { ok: false, reason: message };
    return c.json(res, 500);
  }
});

app.post('/api/telemetry/journey/app-ready', async (c) => {
  try {
    const res = await telemetry.appReady();
    return c.json(res);
  } catch {
    return c.json({ receipt: { status: 'JOURNEY_RECEIPT_UNSPECIFIED', message: 'Telemetry unavailable' } });
  }
});

app.post('/api/telemetry/journey/start', async (c) => {
  try {
    const res = await telemetry.startJourney();
    return c.json(res);
  } catch {
    return c.json({
      journeyId: '',
      receipt: { status: 'JOURNEY_RECEIPT_UNSPECIFIED', message: 'Telemetry unavailable' },
    });
  }
});

app.post('/api/telemetry/journey/progress', async (c) => {
  try {
    const body = (await c.req.json()) as TelemetryJourneyProgressRequest;
    const res = await telemetry.journeyProgress(body);
    return c.json(res);
  } catch {
    return c.json({ receipt: { status: 'JOURNEY_RECEIPT_UNSPECIFIED', message: 'Telemetry unavailable' } });
  }
});

app.post('/api/telemetry/journey/interaction', async (c) => {
  try {
    const body = (await c.req.json()) as TelemetryJourneyInteractionRequest;
    const res = await telemetry.journeyInteraction({
      journeyId: body.journeyId ?? '',
      action: body.action,
      actionDetails: body.actionDetails ?? '',
    });
    return c.json(res);
  } catch {
    return c.json({ receipt: { status: 'JOURNEY_RECEIPT_UNSPECIFIED', message: 'Telemetry unavailable' } });
  }
});

app.post('/api/telemetry/journey/end', async (c) => {
  try {
    const body = (await c.req.json()) as TelemetryJourneyEndRequest;
    const res = await telemetry.endJourney({
      journeyId: body.journeyId,
      complete: body.complete ?? false,
      game: body.game,
    });
    return c.json(res);
  } catch {
    return c.json({ receipt: { status: 'JOURNEY_RECEIPT_UNSPECIFIED', message: 'Telemetry unavailable' } });
  }
});

async function createInteractivePost(subredditName: string) {
  const routeId = getTodayUtcRouteId();
  const route = generateDailyRoute(routeId);
  return await reddit.submitCustomPost({
    subredditName,
    title: `Dilemma Express — Daily Route #${route.routeNumber} (${route.modifier.name})`,
  });
}

app.post('/internal/on-app-install', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json({ status: 'error', message: 'Missing subredditName in context' }, 400);
    }
    const post = await createInteractivePost(subredditName);
    return c.json({
      status: 'success',
      message: `Created Dilemma Express post ${post.id} in r/${subredditName}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create post on install';
    return c.json({ status: 'error', message }, 400);
  }
});

app.post('/internal/menu/post-create', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json({ showToast: 'Missing subredditName in context' }, 400);
    }
    const post = await createInteractivePost(subredditName);
    return c.json({
      navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create post';
    return c.json({ showToast: message }, 400);
  }
});

app.post('/internal/scheduler/daily-post', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json({ status: 'skipped', reason: 'Missing subredditName' });
    }
    const todayId = getTodayUtcRouteId();
    const lockKey = `daily_post_created:${todayId}:${subredditName}`;
    const alreadyPosted = await redis.get(lockKey);
    if (alreadyPosted) {
      return c.json({ status: 'skipped', reason: 'Already posted today' });
    }
    const post = await createInteractivePost(subredditName);
    await redis.set(lockKey, post.id);
    return c.json({ status: 'ok', postId: post.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Scheduled daily post failed';
    return c.json({ status: 'error', message }, 500);
  }
});

serve({
  fetch: app.fetch,
  port: getServerPort(),
  createServer,
});
