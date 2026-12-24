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

const SWEETENERSHOP_CHANNEL_ID = 'UCBQHgWYVmY9ee6Ou61Z7MmA';
const YOUTUBE_RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${SWEETENERSHOP_CHANNEL_ID}`;
const CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_AUDIO_NOTE =
  'all affirmations use my “are” over “have” concept. they are repeated in 2x speed and layered at least four x seven times over the span of the video.';

let cachedUploads: YouTubeSyncedSubliminal[] = [];
let cacheExpiresAt = 0;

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
  const primary = `${title} ${tagline}`.toLowerCase();
  if (/\bsubliminal booster\b|\bbooster\b|combat a negative mindset|manifestation abilities/.test(primary)) {
    return 'boosters';
  }
  if (/\b(face|eyes|eye|lash|lashes|nose|lips|skin|jaw|cheek|brow|brows|doll-like|dolly)\b/.test(primary)) {
    return 'face';
  }
  if (/\b(body|waist|hips|hourglass|slim|silhouette|bust|stomach|legs|calves|thighs|height|toned)\b/.test(primary)) {
    return 'body';
  }
  if (/\b(mindset|confidence|abundance|self-love|calm|peace|lucky|aura|focus|study)\b/.test(primary)) {
    return 'mindset';
  }
  const full = rawDescription.slice(0, 600).toLowerCase();
  if (/\b(skin|face|eyes|nose)\b/.test(full)) return 'face';
  if (/\b(body|waist|hips|slim)\b/.test(full)) return 'body';
  return 'mindset';
}

function benefitToAffirmation(benefit: string): string {
  let line = benefit.trim();
  if (!line) return '';
  if (/^(a person |the embodiment |someone )/i.test(line)) {
    line = `i am ${line}`;
  } else if (/^healed from\b/i.test(line)) {
    line = `i am ${line}`;
  } else if (/^confident,\s*/i.test(line)) {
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

  // Opening tagline sits before the decorative angel-wing divider
  const introChunk = cleanDesc.split(/𓏲/)[0]?.trim() || '';
  const tagline = (introChunk || `${title.toLowerCase()} subliminal release from @sweetenershop.`)
    .replace(/\s+/g, ' ')
    .slice(0, 240);

  // Benefits section sits between "with this subliminal" and "the formula:" / "listening tips"
  const benefitsMatch = cleanDesc.match(
    /with this subliminal[^:]*:\s*([\s\S]*?)(?:the formula:|listening tips|𓏲|$)/i,
  );
  const rawBenefitsChunk = benefitsMatch?.[1] || '';

  const parsedBenefits = rawBenefitsChunk
    .split(/꒰১\s*໒꒱|\n+/)
    .map((line) => line.replace(/calm version\s*:.*$/i, '').trim())
    .filter((line) => line.length >= 3 && !/^https?:\/\//i.test(line))
    .map((line) => line.slice(0, 240))
    .slice(0, 20);

  const benefits =
    parsedBenefits.length > 0
      ? parsedBenefits
      : [`${title.toLowerCase()} subliminal audio from @sweetenershop.`];

  const affirmations = benefits
    .map((b) => benefitToAffirmation(b))
    .filter(Boolean)
    .slice(0, 60);

  return {
    tagline,
    benefits,
    affirmations: affirmations.length > 0 ? affirmations : benefits,
    audioNote: DEFAULT_AUDIO_NOTE.slice(0, 200),
  };
}

export async function fetchYouTubeChannelUploads(
  forceRefresh = false,
): Promise<YouTubeSyncedSubliminal[]> {
  const now = Date.now();
  if (!forceRefresh && cachedUploads.length > 0 && now < cacheExpiresAt) {
    return cachedUploads;
  }

  const response = await fetch(YOUTUBE_RSS_URL, {
    headers: {
      Accept: 'application/atom+xml, application/xml, text/xml',
      'User-Agent': 'sweetener-subliminals/1.0',
    },
  });

  if (!response.ok) {
    if (cachedUploads.length > 0) return cachedUploads;
    throw new Error(`YouTube feed returned HTTP ${response.status}`);
  }

  const xml = await response.text();
  const entryMatches = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  const usedSlugs = new Set<string>();
  const items: YouTubeSyncedSubliminal[] = [];

  for (const match of entryMatches) {
    const block = match[1];
    const youtubeId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) continue;

    const rawTitle = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').trim();
    const title = (rawTitle || 'untitled release').slice(0, 120);
    const rawDesc = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || '';
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
    const mediaThumb =
      block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1]?.trim() ||
      `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;

    let slug = makeSlug(title, youtubeId);
    if (usedSlugs.has(slug)) {
      slug = `${slug.slice(0, 95)}-${youtubeId.toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(0, 120);
    }
    usedSlugs.add(slug);

    const parsed = parseDescription(title, rawDesc);
    const category = inferCategory(title, parsed.tagline, rawDesc);

    items.push({
      id: slug,
      title,
      slug,
      category,
      durationLabel: 'youtube',
      youtubeUrl: `https://youtu.be/${youtubeId}`,
      youtubeId,
      thumbnailUrl: mediaThumb.startsWith('https://')
        ? mediaThumb.slice(0, 400)
        : `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      tagline: parsed.tagline,
      audioNote: parsed.audioNote,
      benefits: parsed.benefits,
      affirmations: parsed.affirmations,
      featured: true,
      publishedAt,
    });
  }

  cachedUploads = items;
  cacheExpiresAt = now + CACHE_TTL_MS;
  return items;
}
