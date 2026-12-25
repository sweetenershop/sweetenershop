export type SubliminalCategory = 'face' | 'body' | 'mindset' | 'boosters';

export interface YouTubeSyncedSubliminal {
  id: string;
  title: string;
  slug: string;
  category: SubliminalCategory;
  durationLabel: string;
  youtubeUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  tagline: string;
  audioNote: string;
  benefits: string[];
  affirmations: string[];
  featured: boolean;
  publishedAt: string;
}

interface RssEntry {
  youtubeId: string;
  title: string;
  rawDesc: string;
  publishedAt: string;
  thumbnailUrl: string;
}

interface ChannelVideoStub {
  youtubeId: string;
  title: string;
  durationLabel: string;
  thumbnailUrl: string;
}

const SWEETENERSHOP_CHANNEL_ID = 'UCO4zYrXrlfBYdmXcMmIUyFg';
const YOUTUBE_RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${SWEETENERSHOP_CHANNEL_ID}`;
const YOUTUBE_VIDEOS_URL = 'https://www.youtube.com/@sweetenershops/videos';
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const CACHE_TTL_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const DEFAULT_AUDIO_NOTE =
  'all affirmations use my “are” over “have” concept. they are repeated in 2x speed and layered at least four x seven times over the span of the video.';

let cachedUploads: YouTubeSyncedSubliminal[] = [];
let cacheExpiresAt = 0;
let inFlightFetch: Promise<YouTubeSyncedSubliminal[]> | null = null;
const descriptionCache = new Map<string, string>();

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function makeSlug(rawTitle: string, youtubeId: string): string {
  const normalized = rawTitle
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return normalized || `release-${youtubeId.toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
}

function inferCategory(title: string, tagline: string, rawDescription: string): SubliminalCategory {
  const normalizedTitle = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const primary = `${normalizedTitle} ${tagline.toLowerCase()}`;

  if (
    /\bsubliminal booster\b|\bbooster\b|\bflush\b|subconscious flush|combat a negative mindset|manifestation abilities/.test(
      primary,
    )
  ) {
    return 'boosters';
  }
  if (
    /\b(face|eyes|eye|lash|lashes|nose|lips|skin|jaw|cheek|brow|brows|doll-like|dolly|smile|teeth|hair|hairline|rapunzel|glow up|glow-up)\b/.test(
      primary,
    )
  ) {
    return 'face';
  }
  if (
    /\b(body|waist|hips|hourglass|slim|silhouette|bust|stomach|legs|calves|thighs|height|toned|slouch|slouching|posture|shoulders|back)\b/.test(
      primary,
    )
  ) {
    return 'body';
  }
  if (
    /\b(mindset|confidence|abundance|self-love|calm|peace|sleep|lucky|aura|focus|study|discipline|consistency|money|cheat mode|viral|fame|attachment|aligned|purpose|yapper|vocal|it factor|main character)\b/.test(
      primary,
    )
  ) {
    return 'mindset';
  }
  const full = rawDescription.slice(0, 600).toLowerCase();
  if (/\b(skin|face|eyes|nose|hair|smile)\b/.test(full)) return 'face';
  if (/\b(body|waist|hips|slim|posture)\b/.test(full)) return 'body';
  return 'mindset';
}

function benefitToAffirmation(benefit: string): string {
  let line = benefit.trim();
  if (!line) return '';
  if (/^(a person |the embodiment |someone )/i.test(line)) {
    line = `i am ${line}`;
  } else if (/^healed from\b/i.test(line)) {
    line = `i am ${line}`;
  } else if (/^(be |confident,\s*)/i.test(line)) {
    line = line.replace(/^be\s+/i, '');
    line = `i am ${line}`;
  }
  line = line
    .replace(/\byou don['’]t\b/gi, 'i don’t')
    .replace(/\byou['’]re\b/gi, 'i am')
    .replace(/\byou are\b/gi, 'i am')
    .replace(/\byourself\b/gi, 'myself')
    .replace(/\byours\b/gi, 'mine')
    .replace(/\byour\b/gi, 'my')
    .replace(/\byou\b/gi, 'i');
  return line.slice(0, 240);
}

function parseDescription(
  title: string,
  rawDesc: string,
): { tagline: string; benefits: string[]; affirmations: string[]; audioNote: string } {
  const cleanDesc = decodeXmlEntities(rawDesc).trim();

  // Strip repetitive banner lines so the actual track description becomes the tagline
  const meaningfulLines = cleanDesc
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 0 &&
        !/^https?:\/\//i.test(l) &&
        !/welcome to babydollverse/i.test(l) &&
        !/^subliminals & manifestation magic/i.test(l) &&
        !/^thank you for listening/i.test(l) &&
        !/^#/.test(l),
    );

  // Opening tagline sits before dividers or section headings
  let introChunk = cleanDesc.split(/𓏲/)[0]?.trim() || '';
  if (
    !introChunk ||
    /welcome to babydollverse/i.test(introChunk) ||
    introChunk.length > 240 ||
    /benefits:/i.test(introChunk.normalize('NFKD'))
  ) {
    const firstDescriptive = meaningfulLines.find(
      (l) =>
        !/^(with this subliminal|benefits:|୨ৎ|✦|🎧|💌)/i.test(l.normalize('NFKD')) &&
        !/^this subliminal has been created/i.test(l),
    );
    introChunk = firstDescriptive || meaningfulLines[0] || '';
  }

  const normalizedForSection = cleanDesc.normalize('NFKD');

  // Support both newer ("with this subliminal...") and earlier ("benefits:") channel formats
  const benefitsMatch =
    cleanDesc.match(
      /with this subliminal[^:]*:\s*([\s\S]*?)(?:the formula:|listening tips|𓏲|$)/i,
    ) ||
    normalizedForSection.match(
      /benefits\s*:\s*([\s\S]*?)(?:the formula:|listening tips|how to listen|notes:|𓏲|$)/i,
    );
  const rawBenefitsChunk = benefitsMatch?.[1] || '';

  const parsedBenefits = rawBenefitsChunk
    .split(/꒰১\s*໒꒱|[✦✧♡⋆•]|\n+/)
    .map((line) =>
      line
        .replace(/^[-–—*]+\s*/, '')
        .replace(/calm version\s*:.*$/i, '')
        .trim(),
    )
    .filter(
      (line) =>
        line.length >= 4 &&
        !/^https?:\/\//i.test(line) &&
        !/^calm version$/i.test(line) &&
        !/^youtube\.com/i.test(line),
    )
    .map((line) => line.slice(0, 240))
    .slice(0, 20);

  // Fallback for tracks that say "benefit list in comments!" — extract descriptive intro sentences
  const sentenceBenefits =
    parsedBenefits.length === 0 && introChunk && !/^this subliminal has been created/i.test(introChunk)
      ? introChunk
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.replace(/౨ৎ/g, '').trim())
          .filter((s) => s.length >= 12)
          .map((s) => s.slice(0, 240))
          .slice(0, 8)
      : [];

  const benefits =
    parsedBenefits.length > 0
      ? parsedBenefits
      : sentenceBenefits.length > 0
        ? sentenceBenefits
        : [`${title.toLowerCase()} subliminal audio from @sweetenershops.`];

  const tagline = (
    introChunk && !/^✦\s*calm version/i.test(introChunk)
      ? introChunk
      : benefits[0] || `${title.toLowerCase()} subliminal release from @sweetenershops.`
  )
    .replace(/\s+/g, ' ')
    .slice(0, 240);

  const affirmations = benefits
    .map((b) => benefitToAffirmation(b))
    .filter(Boolean)
    .slice(0, 60);

  return {
    tagline: tagline || `${title.slice(0, 120)} subliminal release.`.slice(0, 240),
    benefits,
    affirmations: affirmations.length > 0 ? affirmations : benefits,
    audioNote: DEFAULT_AUDIO_NOTE.slice(0, 200),
  };
}

async function fetchWithTimeout(url: string, headers: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal, headers });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRssEntries(): Promise<Map<string, RssEntry>> {
  const map = new Map<string, RssEntry>();
  try {
    const response = await fetchWithTimeout(YOUTUBE_RSS_URL, {
      Accept: 'application/atom+xml, application/xml, text/xml',
      'User-Agent': 'sweetener-subliminals/1.0',
    });
    if (!response.ok) return map;
    const xml = await response.text();
    const entryMatches = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    for (const match of entryMatches) {
      const block = match[1];
      const youtubeId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
      if (!VIDEO_ID_RE.test(youtubeId)) continue;
      const rawTitle = decodeXmlEntities(
        block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '',
      ).trim();
      const rawDesc = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || '';
      const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
      const mediaThumb =
        block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1]?.trim() ||
        `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
      if (rawDesc) {
        descriptionCache.set(youtubeId, rawDesc);
      }
      map.set(youtubeId, {
        youtubeId,
        title: rawTitle,
        rawDesc,
        publishedAt,
        thumbnailUrl: mediaThumb,
      });
    }
  } catch {
    // Non-blocking: fall back to channel /videos scrape
  }
  return map;
}

async function fetchChannelVideoStubs(): Promise<ChannelVideoStub[]> {
  const response = await fetchWithTimeout(YOUTUBE_VIDEOS_URL, {
    Accept: 'text/html,application/xhtml+xml',
    'Accept-Language': 'en-US,en;q=0.9',
    'User-Agent': 'Mozilla/5.0 (compatible; sweetener-subliminals/1.0)',
  });
  if (!response.ok) {
    throw new Error(`YouTube channel page returned HTTP ${response.status}`);
  }
  const html = await response.text();
  const dataMatch = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!dataMatch) {
    throw new Error('Could not parse YouTube channel video list.');
  }

  const parsed = JSON.parse(dataMatch[1]) as {
    contents?: {
      twoColumnBrowseResultsRenderer?: {
        tabs?: Array<{
          tabRenderer?: {
            title?: string;
            selected?: boolean;
            content?: {
              richGridRenderer?: {
                contents?: Array<{
                  richItemRenderer?: {
                    content?: {
                      lockupViewModel?: {
                        contentId?: string;
                        contentImage?: {
                          thumbnailViewModel?: {
                            overlays?: Array<{
                              thumbnailBottomOverlayViewModel?: {
                                badges?: Array<{
                                  thumbnailBadgeViewModel?: { text?: string };
                                }>;
                              };
                            }>;
                          };
                        };
                        metadata?: {
                          lockupMetadataViewModel?: {
                            title?: { content?: string };
                          };
                        };
                      };
                      videoRenderer?: {
                        videoId?: string;
                        title?: { runs?: Array<{ text?: string }>; simpleText?: string };
                        lengthText?: { simpleText?: string };
                      };
                    };
                  };
                }>;
              };
            };
          };
        }>;
      };
    };
  };

  const tabs = parsed.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const videosTab =
    tabs.find((t) => /videos/i.test(t.tabRenderer?.title || '')) ||
    tabs.find((t) => t.tabRenderer?.content?.richGridRenderer);
  const contents = videosTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const stubs: ChannelVideoStub[] = [];
  const seen = new Set<string>();

  for (const item of contents) {
    const content = item.richItemRenderer?.content;
    if (!content) continue;

    if (content.lockupViewModel) {
      const vm = content.lockupViewModel;
      const youtubeId = (vm.contentId || '').trim();
      if (!VIDEO_ID_RE.test(youtubeId) || seen.has(youtubeId)) continue;
      seen.add(youtubeId);
      const title = (vm.metadata?.lockupMetadataViewModel?.title?.content || '').trim();
      const badgeText =
        vm.contentImage?.thumbnailViewModel?.overlays?.find(
          (o) => o.thumbnailBottomOverlayViewModel,
        )?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text || '';
      stubs.push({
        youtubeId,
        title,
        durationLabel: badgeText.trim().slice(0, 20) || 'youtube',
        thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      });
    } else if (content.videoRenderer) {
      const vr = content.videoRenderer;
      const youtubeId = (vr.videoId || '').trim();
      if (!VIDEO_ID_RE.test(youtubeId) || seen.has(youtubeId)) continue;
      seen.add(youtubeId);
      const title = (
        vr.title?.runs?.map((r) => r.text || '').join('') ||
        vr.title?.simpleText ||
        ''
      ).trim();
      const durationLabel = (vr.lengthText?.simpleText || '').trim().slice(0, 20) || 'youtube';
      stubs.push({
        youtubeId,
        title,
        durationLabel,
        thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      });
    }
  }

  return stubs;
}

async function fetchVideoDescription(youtubeId: string): Promise<string> {
  if (!VIDEO_ID_RE.test(youtubeId)) return '';
  const cached = descriptionCache.get(youtubeId);
  if (cached !== undefined) return cached;

  try {
    const response = await fetchWithTimeout(`https://www.youtube.com/watch?v=${youtubeId}`, {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent': 'Mozilla/5.0 (compatible; sweetener-subliminals/1.0)',
    });
    if (!response.ok) return '';
    const html = await response.text();
    const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
    if (!match) return '';

    const data = JSON.parse(match[1]) as {
      engagementPanels?: Array<{
        engagementPanelSectionListRenderer?: {
          panelIdentifier?: string;
          content?: {
            structuredDescriptionContentRenderer?: {
              items?: Array<{
                expandableVideoDescriptionBodyRenderer?: {
                  attributedDescriptionBodyText?: { content?: string };
                };
              }>;
            };
          };
        };
      }>;
    };

    const panel = (data.engagementPanels || []).find(
      (p) =>
        p.engagementPanelSectionListRenderer?.panelIdentifier ===
        'engagement-panel-structured-description',
    );
    const items =
      panel?.engagementPanelSectionListRenderer?.content?.structuredDescriptionContentRenderer
        ?.items || [];
    const desc =
      items.find((i) => i.expandableVideoDescriptionBodyRenderer)
        ?.expandableVideoDescriptionBodyRenderer?.attributedDescriptionBodyText?.content || '';

    if (desc) {
      descriptionCache.set(youtubeId, desc);
    }
    return desc;
  } catch {
    return '';
  }
}

async function loadAllChannelUploads(): Promise<YouTubeSyncedSubliminal[]> {
  const [rssResult, stubsResult] = await Promise.allSettled([
    fetchRssEntries(),
    fetchChannelVideoStubs(),
  ]);

  const rssMap = rssResult.status === 'fulfilled' ? rssResult.value : new Map<string, RssEntry>();
  const stubs = stubsResult.status === 'fulfilled' ? stubsResult.value : [];

  // Combine ordered /videos list with any RSS-only entries
  const orderedStubs: ChannelVideoStub[] = [...stubs];
  const seenIds = new Set(orderedStubs.map((s) => s.youtubeId));
  for (const [youtubeId, entry] of rssMap.entries()) {
    if (!seenIds.has(youtubeId)) {
      seenIds.add(youtubeId);
      orderedStubs.push({
        youtubeId,
        title: entry.title,
        durationLabel: 'youtube',
        thumbnailUrl: entry.thumbnailUrl || `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      });
    }
  }

  if (orderedStubs.length === 0) {
    if (cachedUploads.length > 0) return cachedUploads;
    throw new Error('No uploads returned from @sweetenershops');
  }

  // Hydrate full descriptions for older channel videos outside RSS feed (concurrency capped at 4)
  const missingDescIds = orderedStubs
    .map((s) => s.youtubeId)
    .filter((id) => !rssMap.has(id) && !descriptionCache.has(id));

  for (let i = 0; i < missingDescIds.length; i += 4) {
    const batch = missingDescIds.slice(i, i + 4);
    await Promise.all(batch.map((id) => fetchVideoDescription(id)));
  }

  const usedSlugs = new Set<string>();
  const items: YouTubeSyncedSubliminal[] = [];

  for (const stub of orderedStubs) {
    const rss = rssMap.get(stub.youtubeId);
    const title = ((stub.title || rss?.title || 'untitled release').trim()).slice(0, 120);
    const rawDesc = rss?.rawDesc || descriptionCache.get(stub.youtubeId) || '';
    const publishedAt = rss?.publishedAt || '';
    const thumbnailUrl = (
      rss?.thumbnailUrl ||
      stub.thumbnailUrl ||
      `https://i.ytimg.com/vi/${stub.youtubeId}/hqdefault.jpg`
    )
      .slice(0, 400);

    let slug = makeSlug(title, stub.youtubeId);
    if (usedSlugs.has(slug)) {
      slug = `${slug.slice(0, 95)}-${stub.youtubeId.toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(
        0,
        120,
      );
    }
    usedSlugs.add(slug);

    const parsed = parseDescription(title, rawDesc);
    const category = inferCategory(title, parsed.tagline, rawDesc);

    items.push({
      id: slug,
      title,
      slug,
      category,
      durationLabel: (stub.durationLabel || 'youtube').slice(0, 20),
      youtubeUrl: `https://youtu.be/${stub.youtubeId}`,
      youtubeId: stub.youtubeId,
      thumbnailUrl: thumbnailUrl.startsWith('https://')
        ? thumbnailUrl
        : `https://i.ytimg.com/vi/${stub.youtubeId}/hqdefault.jpg`,
      tagline: parsed.tagline,
      audioNote: parsed.audioNote,
      benefits: parsed.benefits,
      affirmations: parsed.affirmations,
      featured: true,
      publishedAt,
    });
  }

  cachedUploads = items;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return items;
}

export async function fetchYouTubeChannelUploads(
  forceRefresh = false,
): Promise<YouTubeSyncedSubliminal[]> {
  const now = Date.now();
  if (!forceRefresh && cachedUploads.length > 0 && now < cacheExpiresAt) {
    return cachedUploads;
  }

  if (!inFlightFetch) {
    inFlightFetch = loadAllChannelUploads().finally(() => {
      inFlightFetch = null;
    });
  }

  return inFlightFetch;
}
