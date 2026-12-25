export type SubliminalCategory = 'face' | 'body' | 'mindset' | 'boosters';

export interface CuratedSubliminalCreator {
  id: string;
  name: string;
  handle: string;
  channelId: string;
  youtubeUrl: string;
  focus: string;
  description: string;
  categories: SubliminalCategory[];
}

export interface CreatorYouTubeVideo {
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

// Verified allowlist of active YouTube subliminal creators and their channel IDs.
// Only IDs in this server-side directory can be fetched from YouTube's public Atom RSS feed.
export const CURATED_SUBLIMINAL_CREATORS: CuratedSubliminalCreator[] = [
  {
    id: 'iwantitigotit',
    name: 'i want it, i got it.',
    handle: '@iwantitigotitsubliminals',
    channelId: 'UCGDMlHOo7x8dFe6zXJM09Ow',
    youtubeUrl: 'https://www.youtube.com/@iwantitigotitsubliminals',
    focus: '432hz · law of assumption · instant results',
    description: 'clean, direct affirmations paired with calm frequencies for permanent results and effortless manifestation.',
    categories: ['mindset', 'boosters', 'face'],
  },
  {
    id: 'mozamorph',
    name: 'moza morph',
    handle: '@mozamorph777',
    channelId: 'UCzuU269YUNlJs3ru2kiabsw',
    youtubeUrl: 'https://www.youtube.com/@mozamorph777',
    focus: 'detailed formulas · glow-ups · lifestyle',
    description: 'structured, science-inspired affirmation tracks covering beauty, mindset, luck, and everyday life shifts.',
    categories: ['face', 'body', 'mindset', 'boosters'],
  },
  {
    id: 'baejincafe',
    name: 'baejin cafe',
    handle: '@baejincafe',
    channelId: 'UCk4dLKwvBN_xyZquuO064zQ',
    youtubeUrl: 'https://www.youtube.com/@baejincafe',
    focus: 'soft glow-ups · lucky streaks · daily audio',
    description: 'gentle, cozy aesthetic subliminals designed for daily routines, luck, doll-like beauty, and calm confidence.',
    categories: ['face', 'mindset', 'boosters'],
  },
  {
    id: 'eggtopia',
    name: 'eggtopia',
    handle: '@eggtopiaYT',
    channelId: 'UCItQxN7KjHEhusqnKHqPwSQ',
    youtubeUrl: 'https://www.youtube.com/@eggtopiaYT',
    focus: 'boosters · silent versions · wishlists',
    description: 'playful and uplifting formulas with silent and calm options for aesthetics, academics, and wish fulfillment.',
    categories: ['boosters', 'mindset', 'face'],
  },
  {
    id: 'kapelsu',
    name: 'kapelsu',
    handle: '@kapeIsu',
    channelId: 'UCn1-1rNkvdS4_9dYnYVtfWQ',
    youtubeUrl: 'https://www.youtube.com/@kapeIsu',
    focus: 'minimalist · boosters · self-concept',
    description: 'straightforward, trusted subliminals focused on facial harmony, popularity, luck, and physical result boosters.',
    categories: ['face', 'body', 'boosters'],
  },
  {
    id: 'kottie',
    name: 'KOTTIE',
    handle: '@kottieexe',
    channelId: 'UCcvsXB41b8BYPWwWiy9pMRA',
    youtubeUrl: 'https://www.youtube.com/@kottieexe',
    focus: 'facial features · signature formulas · beauty',
    description: 'popular community favorite known for detailed eye, face, and yearly glow-up subliminal releases.',
    categories: ['face', 'body', 'mindset'],
  },
  {
    id: 'clinxque',
    name: 'clinxque',
    handle: '@clinxque',
    channelId: 'UCOnUCQ5DQInop6aARh0f7vg',
    youtubeUrl: 'https://www.youtube.com/@clinxque',
    focus: 'precise face & hair · aesthetic procedures',
    description: 'targeted, ultra-specific anatomical subliminals for nose, skin, hair, and facial symmetry goals.',
    categories: ['face', 'body'],
  },
  {
    id: 'enchanted-workshop',
    name: 'Enchanted Workshop',
    handle: '@EnchantedWorkshop',
    channelId: 'UCrBF0weXENRVsyawSrZ1Zlw',
    youtubeUrl: 'https://www.youtube.com/@EnchantedWorkshop',
    focus: 'healing · cozy mindset · inner concept',
    description: 'whimsical, deeply comforting tracks for detachment, self-love, creativity, and dream-life aesthetics.',
    categories: ['mindset', 'boosters'],
  },
  {
    id: 'lay-subliminals',
    name: 'Lay Subliminals',
    handle: '@laysubliminals',
    channelId: 'UC6xFVrTbpB7H0VrhggOuFXw',
    youtubeUrl: 'https://www.youtube.com/@laysubliminals',
    focus: 'face bundles · skin & eyes · ease & luck',
    description: 'structured beauty and mindset bundles crafted for glowing skin, ease, blessings, and soft glow-ups.',
    categories: ['face', 'mindset', 'boosters'],
  },
  {
    id: 'sushibcu',
    name: 'sushibcu',
    handle: '@sushibcu',
    channelId: 'UChXNXW3PdrOx3DW6M8w1a8Q',
    youtubeUrl: 'https://www.youtube.com/@sushibcu',
    focus: 'one-listen boosters · beauty · cc',
    description: 'concise booster and visual glow-up subliminals designed to layer easily into daily listening queues.',
    categories: ['face', 'body', 'boosters'],
  },
  {
    id: 'psyche',
    name: 'Psyche',
    handle: '@psyche3109',
    channelId: 'UCH6hVL7LqQ_mCbDAeIvkS-A',
    youtubeUrl: 'https://www.youtube.com/@psyche3109',
    focus: 'body sculpting · face · mmm formula',
    description: 'minimal, calm-audio body and facial subliminals built around Psyche’s structured repetition method.',
    categories: ['body', 'face', 'mindset'],
  },
  {
    id: 'guoba',
    name: 'guoba',
    handle: '@guobasubs',
    channelId: 'UCRH8pFQ5LXdFj-2UCz8MQbA',
    youtubeUrl: 'https://www.youtube.com/@guobasubs',
    focus: 'mindset resets · boosters · glow-ups',
    description: 'high-energy refresh and reset subliminals ideal for clearing resistance before a new listening cycle.',
    categories: ['boosters', 'mindset'],
  },
  {
    id: 'valerie',
    name: 'Valerie',
    handle: '@Valerieher10',
    channelId: 'UCrZ_cNLRakcHhkK-NRMXFkg',
    youtubeUrl: 'https://www.youtube.com/@Valerieher10',
    focus: 'magnetism · romance · main-character energy',
    description: 'short, punchy confidence and attraction subliminals for effortless aura and magnetic presence.',
    categories: ['mindset', 'face'],
  },
  {
    id: 'orion',
    name: 'orion ⋆⭒',
    handle: '@orionsubs',
    channelId: 'UCwcgJOPqFpGjk5Td6mrQOew',
    youtubeUrl: 'https://www.youtube.com/@orionsubs',
    focus: 'glow-ups · transformation · easy mode',
    description: 'bold glow-up and lifestyle transformation tracks designed for ambitious self-reinvention loops.',
    categories: ['face', 'body', 'mindset', 'boosters'],
  },
  {
    id: 'akuo',
    name: 'Akuo Affirmations',
    handle: '@akuosubliminals',
    channelId: 'UCNLvvsB75P4VMubocS3dlmg',
    youtubeUrl: 'https://www.youtube.com/@akuosubliminals',
    focus: 'wealth · health · classic affirmations',
    description: 'long-standing producer of focused health, abundance, confidence, and opportunity subliminal audio.',
    categories: ['mindset', 'body', 'boosters'],
  },
  {
    id: 'high-frequency-guru',
    name: 'High Frequency Guru',
    handle: '@highfrequencyguru',
    channelId: 'UCe_ate-d0WxB7yVoUIP1R4g',
    youtubeUrl: 'https://www.youtube.com/@highfrequencyguru',
    focus: '8-hour sleep loops · rain · self-concept',
    description: 'overnight sleep enchantments and deep self-concept affirmation sessions layered over soft rain.',
    categories: ['mindset', 'boosters'],
  },
  {
    id: 'opia',
    name: 'opia',
    handle: '@daintylamb',
    channelId: 'UC97qq2FD3UaxDEuIeu9wu8w',
    youtubeUrl: 'https://www.youtube.com/@daintylamb',
    focus: 'doll-like face · glow-ups · manifestation',
    description: 'aesthetic beauty and feminine glow-up subliminals covering eyes, nose, bare face, and romantic manifestation.',
    categories: ['face', 'mindset', 'boosters'],
  },
  {
    id: 'vortex-success',
    name: 'Vortex Success',
    handle: '@vortexsuccess',
    channelId: 'UCrIOuPmqRLVmHKNGldGf2Kw',
    youtubeUrl: 'https://www.youtube.com/@vortexsuccess',
    focus: 'emotional peace · confidence · boundaries',
    description: 'calm subconscious programming for inner safety, emotional resilience, self-trust, and abundance.',
    categories: ['mindset'],
  },
];

const CREATOR_MAP = new Map<string, CuratedSubliminalCreator>(
  CURATED_SUBLIMINAL_CREATORS.map((creator) => [creator.id, creator]),
);

const CACHE_TTL_MS = 10 * 60 * 1000;
const creatorVideoCache = new Map<string, { items: CreatorYouTubeVideo[]; expiresAt: number }>();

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

function inferCategory(title: string, description: string, fallback: SubliminalCategory): SubliminalCategory {
  const primary = title.toLowerCase();
  if (/\b(booster|flush|reset|permanent results|listen once|one listen|subliminal results)\b/.test(primary)) {
    return 'boosters';
  }
  if (/\b(face|eye|eyes|nose|lip|lips|skin|jaw|hair|lash|lashes|brow|doll|beauty|glow up|glow-up|symmetry|glass skin|clear skin|wonyoung|cheek|alar)\b/.test(primary)) {
    return 'face';
  }
  if (/\b(body|waist|hip|hips|hourglass|slim|height|calves|ankle|ankles|thigh|stomach|toned|health|organ|weight|silhouette)\b/.test(primary)) {
    return 'body';
  }
  if (/\b(money|wealth|luck|lucky|win streak|wishlist|love|obsessed|fall|popular|popularity|confidence|self|peace|safe|mindset|manifest|reality|sleep|million)\b/.test(primary)) {
    return 'mindset';
  }
  const snippet = description.slice(0, 400).toLowerCase();
  if (/\b(booster|flush|permanent)\b/.test(snippet)) return 'boosters';
  if (/\b(face|skin|eyes|nose|lips|hair)\b/.test(snippet)) return 'face';
  if (/\b(body|waist|hips|hourglass|health)\b/.test(snippet)) return 'body';
  return fallback;
}

function buildTagline(title: string, rawDesc: string, creatorName: string): string {
  const clean = decodeXmlEntities(rawDesc)
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length >= 16) {
    return clean.slice(0, 220);
  }
  return `${title.toLowerCase()} by ${creatorName.toLowerCase()}.`.slice(0, 220);
}

export function getCuratedCreators(
  query = '',
  category: 'all' | SubliminalCategory = 'all',
): CuratedSubliminalCreator[] {
  const q = query.trim().toLowerCase();
  return CURATED_SUBLIMINAL_CREATORS.filter((creator) => {
    const matchesCategory = category === 'all' || creator.categories.includes(category);
    if (!matchesCategory) return false;
    if (!q) return true;
    return (
      creator.name.toLowerCase().includes(q) ||
      creator.handle.toLowerCase().includes(q) ||
      creator.focus.toLowerCase().includes(q) ||
      creator.description.toLowerCase().includes(q) ||
      creator.categories.some((c) => c.includes(q))
    );
  });
}

export async function fetchCreatorCatalog(
  creatorId: string,
  forceRefresh = false,
): Promise<{ creator: CuratedSubliminalCreator; items: CreatorYouTubeVideo[] } | null> {
  const creator = CREATOR_MAP.get(creatorId);
  if (!creator) return null;

  const now = Date.now();
  const cached = creatorVideoCache.get(creator.id);
  if (!forceRefresh && cached && now < cached.expiresAt) {
    return { creator, items: cached.items };
  }

  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(creator.channelId)}`;
  const response = await fetch(rssUrl, {
    headers: {
      Accept: 'application/atom+xml, application/xml, text/xml',
      'User-Agent': 'sweetener-subliminals/1.0',
    },
  });

  if (!response.ok) {
    if (cached && cached.items.length > 0) {
      return { creator, items: cached.items };
    }
    throw new Error(`YouTube feed returned HTTP ${response.status}`);
  }

  const xml = await response.text();
  const entryMatches = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 15);
  const fallbackCategory = creator.categories[0] || 'mindset';
  const items: CreatorYouTubeVideo[] = [];

  for (const match of entryMatches) {
    const block = match[1];
    const youtubeId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) continue;

    const rawTitle = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').trim();
    const title = (rawTitle || 'untitled subliminal').slice(0, 120);
    const rawDesc = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || '';
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
    const rawThumb =
      block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1]?.trim() ||
      `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
    const thumbnailUrl = rawThumb.startsWith('https://')
      ? rawThumb.slice(0, 400)
      : `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;

    items.push({
      id: `yt-${youtubeId}`,
      youtubeId,
      title,
      creatorId: creator.id,
      creatorName: creator.name.slice(0, 80),
      creatorHandle: creator.handle.slice(0, 60),
      category: inferCategory(title, rawDesc, fallbackCategory),
      durationLabel: (creator.id === 'iwantitigotit' ? 'iwiigi' : creator.name).toLowerCase().slice(0, 20),
      youtubeUrl: `https://youtu.be/${youtubeId}`,
      thumbnailUrl,
      tagline: buildTagline(title, rawDesc, creator.name),
      publishedAt,
    });
  }

  creatorVideoCache.set(creator.id, { items, expiresAt: now + CACHE_TTL_MS });
  return { creator, items };
}
