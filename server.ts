import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import { moderateUserText, type ModerationContext } from './server/moderation.ts';
import { fetchYouTubeChannelUploads } from './server/youtubeFeed.ts';
import {
  fetchCreatorCatalog,
  getCuratedCreators,
  type SubliminalCategory,
} from './server/subliminalCreators.ts';
import { resolveYouTubeInput } from './server/youtubeResolve.ts';

const PINTEREST_AUTHORIZE_URL = 'https://www.pinterest.com/oauth/';
const PINTEREST_TOKEN_URL = 'https://api.pinterest.com/v5/oauth/token';
const PINTEREST_API_BASE = 'https://api.pinterest.com/v5';
const PINTEREST_SCOPE = 'boards:read,boards:read_secret,pins:read,pins:read_secret';

const app = express();
// Nginx terminates TLS and forwards X-Forwarded-Proto: https in Cloud Run preview
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function sanitizeHttpsUrl(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function pickPinImageUrl(pin: Record<string, unknown>): string {
  const media = pin['media'] as
    | { images?: Record<string, { url?: unknown }> }
    | undefined;
  const images = media?.images;
  if (!images || typeof images !== 'object') return '';
  const preferredKeys = ['600x', '1200x', 'originals', '400x300', '150x150'];
  for (const key of preferredKeys) {
    const candidate = sanitizeHttpsUrl(images[key]?.url);
    if (candidate) return candidate;
  }
  for (const variant of Object.values(images)) {
    const candidate = sanitizeHttpsUrl(variant?.url);
    if (candidate) return candidate;
  }
  return '';
}

function isPinterestConfigured(): boolean {
  return Boolean(
    process.env['PINTEREST_CLIENT_ID']?.trim() &&
      process.env['PINTEREST_CLIENT_SECRET']?.trim(),
  );
}

// 1. Return Pinterest OAuth authorization URL and set browser-bound state nonce cookie
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['PINTEREST_CLIENT_ID']?.trim();
  const clientSecret = process.env['PINTEREST_CLIENT_SECRET']?.trim();
  if (!clientId || !clientSecret) {
    res.status(400).json({
      configured: false,
      error:
        'Pinterest OAuth is not configured yet. Add PINTEREST_CLIENT_ID and PINTEREST_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: PINTEREST_SCOPE,
    state,
  });

  res.json({ url: `${PINTEREST_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. OAuth callback handler (with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  const clientId = process.env['PINTEREST_CLIENT_ID']?.trim() || '';
  const clientSecret = process.env['PINTEREST_CLIENT_SECRET']?.trim() || '';
  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Pinterest OAuth secrets missing'));
    return;
  }

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');
    const tokenResp = await fetch(PINTEREST_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      scope?: string;
      message?: string;
      error?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.message || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token, tokenData.scope);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Pinterest OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Pinterest token exchange failed'));
  }
});

// 3. Connection status
app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  res.json({
    configured: isPinterestConfigured(),
    connected: Boolean(getSessionToken(sid)),
  });
});

// 4. Logout (enforces exact Origin header on cookie-authenticated mutation)
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5. Fetch user's Pinterest boards (public and secret/private)
app.get('/api/pinterest/boards', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const accessToken = getSessionToken(sid);
  if (!accessToken) {
    res.status(401).json({ error: 'Not connected to Pinterest.' });
    return;
  }

  const fetchBoardsPage = async (privacyParam: 'PUBLIC_AND_SECRET' | 'PUBLIC') => {
    const collected: Array<Record<string, unknown>> = [];
    let bookmark: string | undefined;
    for (let page = 0; page < 3; page++) {
      const params = new URLSearchParams({
        page_size: '100',
        privacy: privacyParam,
      });
      if (bookmark) params.set('bookmark', bookmark);

      const apiRes = await fetch(`${PINTEREST_API_BASE}/boards?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      });

      if (apiRes.status === 401) {
        return { status: 401 as const, items: [] as Array<Record<string, unknown>>, error: 'Pinterest session expired. Please reconnect.' };
      }

      const payload = (await apiRes.json()) as {
        items?: Array<Record<string, unknown>>;
        bookmark?: string;
        message?: string;
      };

      if (!apiRes.ok) {
        return {
          status: apiRes.status,
          items: [] as Array<Record<string, unknown>>,
          error: payload.message || 'Could not load Pinterest boards.',
        };
      }

      if (Array.isArray(payload.items)) {
        collected.push(...payload.items);
      }

      if (typeof payload.bookmark === 'string' && payload.bookmark.trim()) {
        bookmark = payload.bookmark.trim();
      } else {
        break;
      }
    }
    return { status: 200 as const, items: collected, error: '' };
  };

  try {
    let includesSecretBoards = true;
    let result = await fetchBoardsPage('PUBLIC_AND_SECRET');

    if (result.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      res.status(401).json({ error: result.error });
      return;
    }

    // If an older token lacks boards:read_secret, gracefully fall back to public boards
    if (result.status === 403) {
      includesSecretBoards = false;
      result = await fetchBoardsPage('PUBLIC');
      if (result.status === 401) {
        deleteSessionToken(sid);
        res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
        res.status(401).json({ error: result.error });
        return;
      }
    }

    if (result.status !== 200) {
      res.status(result.status).json({
        error: result.error || 'Could not load Pinterest boards.',
      });
      return;
    }

    const items = result.items
      .filter((b) => typeof b['id'] === 'string' && typeof b['name'] === 'string')
      .map((b) => {
        const media = b['media'] as { image_cover_url?: unknown } | undefined;
        const rawPrivacy = typeof b['privacy'] === 'string' ? b['privacy'].toUpperCase() : 'PUBLIC';
        const privacy =
          rawPrivacy === 'SECRET'
            ? 'SECRET'
            : rawPrivacy === 'PROTECTED'
              ? 'PROTECTED'
              : 'PUBLIC';
        return {
          id: String(b['id']),
          name: String(b['name']).slice(0, 120),
          description: typeof b['description'] === 'string' ? b['description'].slice(0, 240) : '',
          pinCount: typeof b['pin_count'] === 'number' ? b['pin_count'] : 0,
          coverUrl: sanitizeHttpsUrl(media?.image_cover_url),
          privacy,
        };
      });

    res.json({ items, includesSecretBoards });
  } catch (err) {
    console.error('Pinterest boards proxy error:', err);
    res.status(500).json({ error: 'Could not reach Pinterest right now.' });
  }
});

// 6. Fetch user's Pinterest pins (all pins or by board)
app.get('/api/pinterest/pins', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const accessToken = getSessionToken(sid);
  if (!accessToken) {
    res.status(401).json({ error: 'Not connected to Pinterest.' });
    return;
  }

  const rawBoardId = typeof req.query['boardId'] === 'string' ? req.query['boardId'].trim() : '';
  if (rawBoardId && !/^[a-zA-Z0-9_-]{1,64}$/.test(rawBoardId)) {
    res.status(400).json({ error: 'Invalid boardId parameter.' });
    return;
  }

  const rawBookmark = typeof req.query['bookmark'] === 'string' ? req.query['bookmark'].trim() : '';
  if (rawBookmark.length > 400) {
    res.status(400).json({ error: 'Invalid bookmark parameter.' });
    return;
  }

  const queryParams = new URLSearchParams({ page_size: '24' });
  if (rawBookmark) queryParams.set('bookmark', rawBookmark);

  const endpoint = rawBoardId
    ? `${PINTEREST_API_BASE}/boards/${encodeURIComponent(rawBoardId)}/pins?${queryParams.toString()}`
    : `${PINTEREST_API_BASE}/pins?${queryParams.toString()}`;

  try {
    const apiRes = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    if (apiRes.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      res.status(401).json({ error: 'Pinterest session expired. Please reconnect.' });
      return;
    }

    const payload = (await apiRes.json()) as {
      items?: Array<Record<string, unknown>>;
      bookmark?: string;
      message?: string;
    };

    if (!apiRes.ok) {
      const errorMsg =
        apiRes.status === 403 && rawBoardId
          ? 'Could not open this private board. Try disconnecting and reconnecting Pinterest to approve private board access.'
          : payload.message || 'Could not load Pinterest pins.';
      res.status(apiRes.status).json({
        error: errorMsg,
      });
      return;
    }

    const items = (payload.items || [])
      .map((pin) => {
        const imageUrl = pickPinImageUrl(pin);
        if (!imageUrl) return null;
        return {
          id: typeof pin['id'] === 'string' ? pin['id'] : '',
          title: typeof pin['title'] === 'string' ? pin['title'].trim().slice(0, 100) : '',
          description:
            typeof pin['description'] === 'string' ? pin['description'].trim().slice(0, 320) : '',
          imageUrl,
          boardId: typeof pin['board_id'] === 'string' ? pin['board_id'] : '',
          link: sanitizeHttpsUrl(pin['link']),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item && item.id));

    res.json({
      items,
      bookmark: typeof payload.bookmark === 'string' ? payload.bookmark : null,
    });
  } catch (err) {
    console.error('Pinterest pins proxy error:', err);
    res.status(500).json({ error: 'Could not reach Pinterest right now.' });
  }
});

// 7. Message & post moderation endpoint (deterministic rules + Gemini safety check)
const moderateRateBuckets = new Map<string, number[]>();
const MODERATE_WINDOW_MS = 60 * 1000;
const MODERATE_MAX_PER_MIN = 40;
const VALID_MODERATION_CONTEXTS = new Set<ModerationContext>([
  'post',
  'reply',
  'direct_message',
]);

app.post('/api/moderate', async (req, res) => {
  const originHeader = req.headers.origin;
  if (originHeader) {
    let sameHost = isAllowedRequestOrigin(originHeader);
    if (!sameHost) {
      try {
        const originHost = new URL(originHeader).host;
        const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
        sameHost = Boolean(reqHost && originHost === reqHost);
      } catch {
        sameHost = false;
      }
    }
    if (!sameHost) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
  }

  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  const timestamps = (moderateRateBuckets.get(clientIp) || []).filter(
    (t) => now - t < MODERATE_WINDOW_MS,
  );
  if (timestamps.length >= MODERATE_MAX_PER_MIN) {
    res.status(429).json({ error: 'Too many moderation requests. Please wait a moment.' });
    return;
  }
  timestamps.push(now);
  moderateRateBuckets.set(clientIp, timestamps);
  if (moderateRateBuckets.size > 2000) {
    for (const [k, list] of moderateRateBuckets.entries()) {
      if (list.every((t) => now - t >= MODERATE_WINDOW_MS)) {
        moderateRateBuckets.delete(k);
      }
    }
  }

  const rawText = req.body?.text;
  const rawContext = req.body?.context;
  if (typeof rawText !== 'string' || rawText.length > 2500) {
    res.status(400).json({ error: 'Invalid message text payload.' });
    return;
  }
  const context: ModerationContext = VALID_MODERATION_CONTEXTS.has(rawContext)
    ? rawContext
    : 'post';

  const verdict = await moderateUserText(rawText, context);
  res.json(verdict);
});

// 8. Automatic @sweetenershop YouTube channel uploads feed (zero API key required)
app.get('/api/youtube/uploads', async (req, res) => {
  try {
    const refresh = req.query['refresh'] === '1' || req.query['force'] === '1';
    const items = await fetchYouTubeChannelUploads(refresh);
    res.json({ items });
  } catch (err) {
    console.error('YouTube uploads sync error:', err);
    res.status(500).json({ items: [], error: 'Could not reach YouTube channel feed.' });
  }
});

// 8b. Curated subliminal creators directory (strict allowlist — no open YouTube search)
const VALID_CREATOR_CATEGORIES = new Set<string>(['all', 'face', 'body', 'mindset', 'boosters']);

app.get('/api/youtube/creators', (req, res) => {
  const rawQuery = typeof req.query['q'] === 'string' ? req.query['q'].slice(0, 80) : '';
  const rawCat = typeof req.query['category'] === 'string' ? req.query['category'] : 'all';
  const category = VALID_CREATOR_CATEGORIES.has(rawCat)
    ? (rawCat as 'all' | SubliminalCategory)
    : 'all';
  const items = getCuratedCreators(rawQuery, category);
  res.json({ items });
});

app.get('/api/youtube/creators/:creatorId/videos', async (req, res) => {
  const creatorId = String(req.params['creatorId'] || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{2,64}$/.test(creatorId)) {
    res.status(400).json({ error: 'Invalid creator identifier.' });
    return;
  }
  const refresh = req.query['refresh'] === '1' || req.query['force'] === '1';
  try {
    const result = await fetchCreatorCatalog(creatorId, refresh);
    if (!result) {
      res.status(404).json({ error: 'Creator not found in curated subliminal directory.' });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Creator catalog fetch error:', err);
    res.status(502).json({ error: 'Could not load videos from YouTube right now.' });
  }
});

// 8c. Resolve a single custom YouTube video or public playlist URL (strict allowlist + ID-only fetches)
const ytResolveRateBuckets = new Map<string, number[]>();
const YT_RESOLVE_WINDOW_MS = 60 * 1000;
const YT_RESOLVE_MAX_PER_MIN = 25;

app.get('/api/youtube/resolve', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  const timestamps = (ytResolveRateBuckets.get(clientIp) || []).filter(
    (t) => now - t < YT_RESOLVE_WINDOW_MS,
  );
  if (timestamps.length >= YT_RESOLVE_MAX_PER_MIN) {
    res.status(429).json({ error: 'Too many link lookups. Please wait a moment and try again.' });
    return;
  }
  timestamps.push(now);
  ytResolveRateBuckets.set(clientIp, timestamps);
  if (ytResolveRateBuckets.size > 2000) {
    for (const [k, list] of ytResolveRateBuckets.entries()) {
      if (list.every((t) => now - t >= YT_RESOLVE_WINDOW_MS)) {
        ytResolveRateBuckets.delete(k);
      }
    }
  }

  const rawUrl = typeof req.query['url'] === 'string' ? req.query['url'].trim() : '';
  if (!rawUrl || rawUrl.length > 500) {
    res.status(400).json({ error: 'Paste a valid YouTube video or playlist link.' });
    return;
  }

  try {
    const result = await resolveYouTubeInput(rawUrl);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load that YouTube link.';
    const isClientError =
      /valid YouTube|private|empty|not found|embedding disabled/i.test(message);
    res.status(isClientError ? 400 : 502).json({ error: message });
  }
});

// Ensure browsers holding a legacy PWA service worker or manifest drop them immediately
app.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.status(404).end();
});

app.get(['/sw.js', '/dev-sw.js'], (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.type('application/javascript');
  const swDir = process.env['NODE_ENV'] === 'production' ? 'dist' : 'public';
  res.sendFile(path.resolve(swDir, 'sw.js'));
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
