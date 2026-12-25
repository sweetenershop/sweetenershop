export type SubliminalCategory = 'face' | 'body' | 'mindset' | 'boosters';

export interface ResolvedYouTubeVideo {
  id: string;
  youtubeId: string;
  title: string;
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  category: SubliminalCategory;
  durationLabel: string;
  youtubeUrl: string;
  thumbnailUrl: string;
  tagline: string;
  publishedAt: string;
}

export interface ResolvedYouTubePlaylist {
  playlistId: string;
  title: string;
  authorName: string;
  youtubeUrl: string;
  items: ResolvedYouTubeVideo[];
  note?: string;
}

export interface YouTubeResolveResponse {
  kind: 'video' | 'playlist';
  video?: ResolvedYouTubeVideo;
  playlist?: ResolvedYouTubePlaylist;
  note?: string;
}

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{12,64}$/;
const FETCH_TIMEOUT_MS = 8000;
const MAX_PLAYLIST_ITEMS = 15;
const MAX_RESPONSE_BYTES = 1_500_000;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

function inferCategory(title: string, description = ''): SubliminalCategory {
  const primary = title.toLowerCase();
  if (
    /\b(booster|flush|reset|permanent results|listen once|one listen|subliminal results)\b/.test(
      primary,
    )
  ) {
    return 'boosters';
  }
  if (
    /\b(face|eye|eyes|nose|lip|lips|skin|jaw|hair|lash|lashes|brow|doll|beauty|glow up|glow-up|symmetry|glass skin|clear skin|cheek|alar)\b/.test(
      primary,
    )
  ) {
    return 'face';
  }
  if (
    /\b(body|waist|hip|hips|hourglass|slim|height|calves|ankle|ankles|thigh|stomach|toned|health|organ|weight|silhouette)\b/.test(
      primary,
    )
  ) {
    return 'body';
  }
  const snippet = description.slice(0, 400).toLowerCase();
  if (/\b(booster|flush|permanent)\b/.test(snippet)) return 'boosters';
  if (/\b(face|skin|eyes|nose|lips|hair)\b/.test(snippet)) return 'face';
  if (/\b(body|waist|hips|hourglass|health)\b/.test(snippet)) return 'body';
  return 'mindset';
}

function sanitizeHandle(rawAuthorUrl: string, authorName: string): string {
  if (rawAuthorUrl) {
    try {
      const parsed = new URL(rawAuthorUrl);
      const handleMatch = parsed.pathname.match(/\/(@[a-zA-Z0-9._-]+)/);
      if (handleMatch) {
        return handleMatch[1].slice(0, 60);
      }
    } catch {
      // ignore malformed URL
    }
  }
  const fallback = authorName
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);
  return fallback ? `@${fallback}`.slice(0, 60) : '@youtube';
}

function sanitizeThumbnail(rawUrl: string, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'i.ytimg.com' ||
        parsed.hostname === 'i9.ytimg.com' ||
        parsed.hostname === 'img.youtube.com')
    ) {
      const str = parsed.toString();
      return str.length <= 400 ? str : fallback;
    }
  } catch {
    // ignore malformed URL
  }
  return fallback;
}

function buildDurationLabel(creatorName: string): string {
  const cleaned = creatorName.trim().toLowerCase().slice(0, 20);
  return cleaned || 'youtube';
}

function buildTagline(title: string, rawDesc: string, creatorName: string): string {
  const clean = decodeXmlEntities(rawDesc)
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length >= 16) {
    return clean.slice(0, 240);
  }
  return `${title.toLowerCase()} by ${creatorName.toLowerCase()}.`.slice(0, 240);
}

export function parseYouTubeUrlIdentifiers(rawInput: string): {
  videoId: string;
  playlistId: string;
  isPrivateOrMixList: boolean;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 500) return null;

  const withScheme =
    /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId = '';
  let playlistId = '';

  if (host === 'youtu.be') {
    const candidate = parsed.pathname.slice(1).split('/')[0] || '';
    if (VIDEO_ID_RE.test(candidate)) {
      videoId = candidate;
    }
  } else {
    const vParam = parsed.searchParams.get('v') || '';
    if (VIDEO_ID_RE.test(vParam)) {
      videoId = vParam;
    } else {
      const pathMatch = parsed.pathname.match(
        /\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})(?:\/|$)/,
      );
      if (pathMatch && VIDEO_ID_RE.test(pathMatch[1])) {
        videoId = pathMatch[1];
      }
    }
  }

  const listParam = (parsed.searchParams.get('list') || '').trim();
  const isPrivateOrMixList =
    listParam === 'WL' ||
    listParam === 'LL' ||
    listParam === 'LM' ||
    /^RD[a-zA-Z0-9_-]*$/.test(listParam);

  if (listParam && !isPrivateOrMixList && PLAYLIST_ID_RE.test(listParam)) {
    playlistId = listParam;
  }

  if (!videoId && !playlistId) {
    if (isPrivateOrMixList) {
      return { videoId: '', playlistId: '', isPrivateOrMixList: true };
    }
    return null;
  }

  return { videoId, playlistId, isPrivateOrMixList };
}

async function fetchWithTimeout(url: string, accept: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: accept,
        'User-Agent': 'sweetener-subliminals/1.0',
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchVideoById(videoId: string): Promise<ResolvedYouTubeVideo> {
  if (!VIDEO_ID_RE.test(videoId)) {
    throw new Error('Invalid YouTube video ID.');
  }
  const canonicalWatchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalWatchUrl)}&format=json`;
  const response = await fetchWithTimeout(oembedUrl, 'application/json');

  if (!response.ok) {
    if (response.status === 404 || response.status === 401 || response.status === 403) {
      throw new Error('That YouTube video could not be loaded (it may be private, deleted, or embedding disabled).');
    }
    throw new Error('Could not reach YouTube to load that video.');
  }

  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error('YouTube returned an unexpectedly large response.');
  }

  const payload = JSON.parse(text) as {
    title?: unknown;
    author_name?: unknown;
    author_url?: unknown;
    thumbnail_url?: unknown;
  };

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 120)
      : 'untitled youtube video';
  const creatorName =
    typeof payload.author_name === 'string' && payload.author_name.trim()
      ? payload.author_name.trim().slice(0, 80)
      : 'youtube';
  const authorUrl = typeof payload.author_url === 'string' ? payload.author_url : '';
  const rawThumb = typeof payload.thumbnail_url === 'string' ? payload.thumbnail_url : '';

  return {
    id: `yt-${videoId}`,
    youtubeId: videoId,
    title,
    creatorId: 'custom-url',
    creatorName,
    creatorHandle: sanitizeHandle(authorUrl, creatorName),
    category: inferCategory(title),
    durationLabel: buildDurationLabel(creatorName),
    youtubeUrl: `https://youtu.be/${videoId}`,
    thumbnailUrl: sanitizeThumbnail(rawThumb, videoId),
    tagline: buildTagline(title, '', creatorName),
    publishedAt: '',
  };
}

async function fetchPlaylistById(playlistId: string): Promise<ResolvedYouTubePlaylist> {
  if (!PLAYLIST_ID_RE.test(playlistId)) {
    throw new Error('Invalid YouTube playlist ID.');
  }
  const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  const response = await fetchWithTimeout(
    rssUrl,
    'application/atom+xml, application/xml, text/xml',
  );

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('That YouTube playlist was not found or is private/unlisted.');
    }
    throw new Error('Could not reach YouTube to load that playlist.');
  }

  const xml = await response.text();
  if (xml.length > MAX_RESPONSE_BYTES) {
    throw new Error('YouTube returned an unexpectedly large playlist feed.');
  }

  const feedHeader = xml.split('<entry>')[0] || xml;
  const rawPlaylistTitle = decodeXmlEntities(
    feedHeader.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '',
  ).trim();
  const rawPlaylistAuthor = decodeXmlEntities(
    feedHeader.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/)?.[1] || '',
  ).trim();

  const entryMatches = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(
    0,
    MAX_PLAYLIST_ITEMS,
  );
  const items: ResolvedYouTubeVideo[] = [];

  for (const match of entryMatches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
    if (!VIDEO_ID_RE.test(videoId)) continue;

    const rawTitle = decodeXmlEntities(
      block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '',
    ).trim();
    const title = (rawTitle || 'untitled youtube video').slice(0, 120);
    const rawAuthor = decodeXmlEntities(
      block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/)?.[1] || '',
    ).trim();
    const creatorName = (rawAuthor || rawPlaylistAuthor || 'youtube').slice(0, 80);
    const rawAuthorUri =
      block.match(/<author>[\s\S]*?<uri>([^<]+)<\/uri>[\s\S]*?<\/author>/)?.[1]?.trim() || '';
    const rawDesc = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || '';
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
    const rawThumb = block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1]?.trim() || '';

    items.push({
      id: `yt-${videoId}`,
      youtubeId: videoId,
      title,
      creatorId: 'custom-url',
      creatorName,
      creatorHandle: sanitizeHandle(rawAuthorUri, creatorName),
      category: inferCategory(title, rawDesc),
      durationLabel: buildDurationLabel(creatorName),
      youtubeUrl: `https://youtu.be/${videoId}`,
      thumbnailUrl: sanitizeThumbnail(rawThumb, videoId),
      tagline: buildTagline(title, rawDesc, creatorName),
      publishedAt,
    });
  }

  if (items.length === 0) {
    throw new Error('That playlist appears empty or private.');
  }

  return {
    playlistId,
    title: (rawPlaylistTitle || 'youtube playlist').slice(0, 80),
    authorName: (rawPlaylistAuthor || 'youtube').slice(0, 80),
    youtubeUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
    items,
    note:
      items.length >= MAX_PLAYLIST_ITEMS
        ? `loaded the first ${MAX_PLAYLIST_ITEMS} videos from youtube’s public playlist feed.`
        : undefined,
  };
}

export async function resolveYouTubeInput(rawInput: string): Promise<YouTubeResolveResponse> {
  const parsed = parseYouTubeUrlIdentifiers(rawInput);
  if (!parsed) {
    throw new Error(
      'Paste a valid YouTube video or playlist link (youtube.com or youtu.be).',
    );
  }

  if (parsed.isPrivateOrMixList && !parsed.videoId) {
    throw new Error(
      'YouTube Mix, Watch Later, and Liked Videos playlists are private and cannot be imported. Try a public playlist link or a single video link.',
    );
  }

  // Case 1: Only a playlist ID
  if (parsed.playlistId && !parsed.videoId) {
    const playlist = await fetchPlaylistById(parsed.playlistId);
    return { kind: 'playlist', playlist };
  }

  // Case 2: Both a video ID and a public playlist ID (e.g., watch?v=...&list=PL...)
  if (parsed.videoId && parsed.playlistId) {
    const [videoResult, playlistResult] = await Promise.allSettled([
      fetchVideoById(parsed.videoId),
      fetchPlaylistById(parsed.playlistId),
    ]);

    const video = videoResult.status === 'fulfilled' ? videoResult.value : undefined;
    const playlist = playlistResult.status === 'fulfilled' ? playlistResult.value : undefined;

    if (video && playlist) {
      return { kind: 'playlist', video, playlist };
    }
    if (video) {
      return {
        kind: 'video',
        video,
        note: 'that playlist could not be read publicly, so we loaded this video instead.',
      };
    }
    if (playlist) {
      return { kind: 'playlist', playlist };
    }
    const reason =
      videoResult.status === 'rejected' && videoResult.reason instanceof Error
        ? videoResult.reason.message
        : 'Could not load that YouTube link.';
    throw new Error(reason);
  }

  // Case 3: Single video (with optional note if user pasted a Mix/private list param)
  const video = await fetchVideoById(parsed.videoId);
  return {
    kind: 'video',
    video,
    note: parsed.isPrivateOrMixList
      ? 'auto-generated mix and private playlists cannot be imported, so we loaded this video instead.'
      : undefined,
  };
}
