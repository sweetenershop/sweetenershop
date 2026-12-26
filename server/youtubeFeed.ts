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
const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;

const DEFAULT_AUDIO_NOTE =
  'all affirmations use my “are” over “have” concept. they are repeated in 2x speed and layered at least four x seven times over the span of the video.';
const NEW_FORMULA_AUDIO_NOTE =
  'new instant results formula with repetitive present-tense affirmations, a built-in manifestation booster, and limiting-belief clearing statements.';
const NEW_FORMULA_EXTRA_AUDIO_NOTE =
  'new extra-layered instant results formula with high-repetition affirmations, a built-in manifestation booster, and blockage-clearing statements.';
const DUAL_PERSON_AUDIO_NOTE =
  'affirmations are repeated in both first and second person (“i” and “you”) with positive, safe, unisex layering for effortless subconscious absorption.';

let cachedUploads: YouTubeSyncedSubliminal[] = [];
let cacheExpiresAt = 0;
let inFlightFetch: Promise<YouTubeSyncedSubliminal[]> | null = null;
const descriptionCache = new Map<string, string>();
const pinnedCommentCache = new Map<string, string>();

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

function cleanSourceText(raw: string): string {
  return decodeXmlEntities(raw)
    .replace(/[\u2028\u2029\r]/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();
}

function nfkdLower(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function stripLeadingDecor(input: string): string {
  return input.replace(/^[^a-zA-Z0-9(]+/, '').trim();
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

function trimAtSentenceOrWord(text: string, maxLen = 240): string {
  const compact = text.replace(/౨ৎ/g, '').replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  const sliced = compact.slice(0, maxLen);
  const lastSentenceEnd = Math.max(
    sliced.lastIndexOf('. '),
    sliced.lastIndexOf('! '),
    sliced.lastIndexOf('? '),
  );
  if (lastSentenceEnd >= 80) {
    return sliced.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace >= 60) {
    return `${sliced.slice(0, lastSpace).replace(/[,;:\-–—]+$/, '').trim()}…`.slice(0, maxLen);
  }
  return sliced.trim();
}

function isBoilerplateLine(rawLine: string): boolean {
  const norm = nfkdLower(rawLine).trim();
  const stripped = stripLeadingDecor(norm);
  if (!norm || !stripped) return true;
  if (/^https?:\/\//i.test(norm) || /^#/.test(norm)) return true;

  return (
    /welcome to babydollverse/.test(norm) ||
    /^subliminals & manifestation magic/.test(stripped) ||
    /^this subliminal has been created/.test(stripped) ||
    /^my new formula includes/.test(stripped) ||
    /^powerful affirmations\s*:\s*instant results formula/.test(stripped) ||
    /^a carefully crafted collection of powerful/.test(stripped) ||
    /^designed to help you immediately step into/.test(stripped) ||
    /^manifestation booster\b/.test(stripped) ||
    /^an additional layer designed to/.test(stripped) ||
    /^blockage remover\b/.test(stripped) ||
    /^affirmations (?:designed|focused)\b/.test(stripped) ||
    /^calm version\s*:/.test(stripped) ||
    /^music version\s*:/.test(stripped) ||
    /^with this subliminal/.test(stripped) ||
    /^(?:the\s+)?benefits\b/.test(stripped) ||
    /benefit list in comments/.test(norm) ||
    /full affirmation list/.test(norm) ||
    /the rest are posted in the comment/.test(norm) ||
    /all affirmations are repeated/.test(norm) ||
    /listening guide/.test(stripped) ||
    /listening tips/.test(stripped) ||
    /^how to book/.test(stripped) ||
    /^fill in my form/.test(stripped) ||
    /^listen overnight for best effect/.test(stripped) ||
    /^headphones are optional/.test(stripped) ||
    /^listen at a comfortable/.test(stripped) ||
    /^drink plenty of water/.test(stripped) ||
    /^detach & trust/.test(stripped) ||
    /^100% safe/.test(stripped) ||
    /thank you for listening/.test(norm) ||
    /^i believe in the concept of/.test(stripped) ||
    /^i tailor all of my affirmations/.test(stripped) ||
    /^the formula\s*:/.test(stripped) ||
    /^my subliminals are not replacements/.test(stripped) ||
    /^there are no bounds to what your reality/.test(stripped) ||
    /^join me on my subliminal/.test(stripped) ||
    /^the\s+.+\s+already yours in the present\b/.test(stripped)
  );
}

function cleanBenefitLine(rawLine: string): string {
  return rawLine
    .replace(/^[-–—*•✦✧♡⋆]+\s*/, '')
    .replace(/calm version\s*:.*$/i, '')
    .replace(/rejection ealthy/gi, 'rejection. healthy')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNoiseBenefitItem(line: string): boolean {
  const norm = nfkdLower(line).trim();
  const stripped = stripLeadingDecor(norm);
  if (norm.length < 4) return true;
  if (/^https?:\/\//i.test(norm) || /^youtube\.com/i.test(norm) || /^#/.test(norm)) return true;
  if (/^(calm version|the benefits|benefits|notes|listening guide|listening tips)$/i.test(stripped)) {
    return true;
  }
  return (
    /the rest are posted in the comment/.test(norm) ||
    /all affirmations are repeated/.test(norm) ||
    /listening guide/.test(norm) ||
    /listen overnight for best effect/.test(norm) ||
    /headphones are optional/.test(norm) ||
    /listen at a comfortable/.test(norm) ||
    /drink plenty of water/.test(norm) ||
    /detach & trust/.test(norm) ||
    /100% safe, unisex/.test(norm) ||
    /how to book a custom subliminal/.test(norm) ||
    /fill in my form/.test(norm) ||
    /thank you for listening/.test(norm) ||
    /welcome to babydollverse/.test(norm) ||
    /benefit list in comments/.test(norm) ||
    /^the\s+.+\s+already yours in the present\b/.test(stripped)
  );
}

function extractInlineBenefits(cleanDesc: string): string[] {
  const normalized = cleanDesc.normalize('NFKD');
  const stopBoundary =
    '(?:\\(the rest are posted|all affirmations are repeated|the formula:|listening tips|listening guide|how to listen|how to book|thank you for listening|notes:|𓏲|🎧|💌|\\n#|#subliminal|$)';

  const withThisMatch = normalized.match(
    new RegExp(`with this subliminal[^:]*:\\s*([\\s\\S]*?)${stopBoundary}`, 'i'),
  );
  const benefitsLabelMatch = normalized.match(
    new RegExp(`(?:^|\\n)\\s*(?:[^a-z0-9\\n]*\\s*)?benefits\\s*:\\s*([\\s\\S]*?)${stopBoundary}`, 'i'),
  );

  const rawChunk = withThisMatch?.[1] || benefitsLabelMatch?.[1] || '';
  if (!rawChunk.trim()) return [];

  const seen = new Set<string>();
  const results: string[] = [];

  for (const part of rawChunk.split(/꒰১\s*໒꒱|[✦✧♡⋆•]|\n+/)) {
    const cleaned = cleanBenefitLine(part);
    if (!cleaned || isNoiseBenefitItem(cleaned)) continue;
    const dedupKey = nfkdLower(cleaned);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    results.push(cleaned.slice(0, 240));
    if (results.length >= 20) break;
  }

  return results;
}

function extractCommentBenefits(rawComment: string): string[] {
  if (!rawComment.trim()) return [];
  const cleanedComment = cleanSourceText(rawComment)
    .replace(/^the\s+benefits[\s౨ৎ˖݁𖥔.⋆✧✦♡]*\n?/i, '')
    .replace(/\n?\s*the\s+[^\n]*already yours in the present[^\n]*$/i, '')
    .trim();

  const seen = new Set<string>();
  const results: string[] = [];

  for (const part of cleanedComment.split(/꒰১\s*໒꒱|[✦✧♡⋆•]|\n+/)) {
    // Handle edge case where closing line is joined after a newline/separator
    const strippedPart = part.replace(/the\s+[^\n✦✧]*already yours in the present[^\n✦✧]*/gi, '');
    const cleaned = cleanBenefitLine(strippedPart);
    if (!cleaned || isNoiseBenefitItem(cleaned)) continue;
    const dedupKey = nfkdLower(cleaned);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    results.push(cleaned.slice(0, 240));
    if (results.length >= 20) break;
  }

  return results;
}

function inferCategory(title: string, tagline: string, rawDescription: string): SubliminalCategory {
  const normalizedTitle = nfkdLower(title);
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
    /\b(mindset|confidence|abundance|self-love|calm|peace|sleep|lucky|aura|focus|study|discipline|consistency|money|cheat mode|viral|fame|attachment|aligned|purpose|yapper|vocal|it factor|main character|missed you|winter|spring|career|job)\b/.test(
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
  let line = benefit.trim().replace(/^[✦✧♡⋆•\-\s]+/, '');
  if (!line) return '';

  // Convert object-position "you" after prepositions/transitive verbs -> "me" before subject replacement
  line = line.replace(
    /\b(to|for|with|from|by|of|around|about|against|toward|towards|into|onto|upon|near|beside|behind|between|within|through|over|under|off|before|after|like|than|surrounding|help|helps|helping|remind|reminds|allow|allows|allowing|let|lets|give|gives|bring|brings|show|shows|tell|tells|keep|keeps|make|makes|find|finds|see|sees|hear|hears|treat|treats|love|loves|adore|adores|respect|respects|celebrate|celebrates|appreciate|appreciates|cherish|cherishes|support|supports|protect|protects|follow|follows|chase|chases|call|calls|watch|watches|complement|complements|compliment|compliments)\s+you\b/gi,
    '$1 me',
  );

  // Convert contractions, possessives, reflexives, and remaining subject pronouns
  line = line
    .replace(/\byou['’]ve\b/gi, 'i’ve')
    .replace(/\byou['’]ll\b/gi, 'i’ll')
    .replace(/\byou['’]d\b/gi, 'i’d')
    .replace(/\byou['’]re\b/gi, 'i am')
    .replace(/\byou are\b/gi, 'i am')
    .replace(/\byou were\b/gi, 'i was')
    .replace(/\byou don['’]t\b/gi, 'i don’t')
    .replace(/\byou didn['’]t\b/gi, 'i didn’t')
    .replace(/\byou won['’]t\b/gi, 'i won’t')
    .replace(/\byou can['’]t\b/gi, 'i can’t')
    .replace(/\byourself\b/gi, 'myself')
    .replace(/\byours\b/gi, 'mine')
    .replace(/\byour\b/gi, 'my')
    .replace(/\byou\b/gi, 'i');

  // Prefix leading noun/adjective/imperative verb clauses cleanly in first person
  if (/^(a person |the embodiment |someone )/i.test(line)) {
    line = `i am ${line}`;
  } else if (/^be\s+/i.test(line)) {
    line = `i am ${line.replace(/^be\s+/i, '')}`;
  } else if (
    /^(healed from|aligned with|worthy of|deserving of|confident\b|calm\b|peaceful\b|well-rested\b|grateful\b|so grateful\b|completely (?:free|safe|secure|aligned)\b|inherently worthy\b|always creative\b|consistently,\s*naturally motivated\b|fully present\b|open to\b)/i.test(
      line,
    )
  ) {
    line = `i am ${line}`;
  } else if (/^(becoming|getting|receiving|living|feeling|loving|glowing|commanding)\b/i.test(line)) {
    line = `i am ${line}`;
  } else if (
    /^(?:(?:naturally|effortlessly|quickly|consistently|calmly|confidently|deeply|openly|freely|always|already)\s+)?(possess|have|had|feel|fall|wake|sleep|remain|enjoy|welcome|allow|treat|give|release|let|step|drift|re-emerge|start|follow|carry|switch|expand|master|command|trust|find|know|believe|recognize|prioritize|establish|settle|communicate|celebrate|appreciate|embody|maintain|radiate|make|attract|experience)\b/i.test(
      line,
    ) ||
    /^no longer\s+[a-z]/i.test(line)
  ) {
    line = `i ${line}`;
  } else if (/^never\s+(need|measure|settle|question|feel|have)\b/i.test(line)) {
    line = `i ${line}`;
  }

  return line.replace(/\s+/g, ' ').trim().slice(0, 240);
}

function resolveAudioNote(title: string, cleanDesc: string): string {
  const norm = nfkdLower(cleanDesc);
  if (/my new formula includes|new,\s*powerful formula/i.test(norm) || /new formula/i.test(title)) {
    return (/extra layered/i.test(title)
      ? NEW_FORMULA_EXTRA_AUDIO_NOTE
      : NEW_FORMULA_AUDIO_NOTE
    ).slice(0, 200);
  }
  if (/all affirmations are repeated in both first\s*&\s*second person/i.test(norm)) {
    return DUAL_PERSON_AUDIO_NOTE.slice(0, 200);
  }
  return DEFAULT_AUDIO_NOTE.slice(0, 200);
}

function parseDescription(
  title: string,
  rawDesc: string,
  pinnedComment = '',
): { tagline: string; benefits: string[]; affirmations: string[]; audioNote: string } {
  const cleanDesc = cleanSourceText(rawDesc);

  const lines = cleanDesc
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract a clean narrative intro paragraph/line before any boilerplate or benefit lists
  const beforeDividers = cleanDesc.split(/𓏲|୨ৎ my new formula|🩰\s*𝐛𝐞𝐧𝐞𝐟𝐢𝐭𝐬|with this subliminal/i)[0] || '';
  const introCandidates = beforeDividers
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 0 &&
        !isBoilerplateLine(l) &&
        !/^[✦✧♡⋆•꒰]/.test(l),
    );

  const fallbackIntro = lines.find(
    (l) => !isBoilerplateLine(l) && !/^[✦✧♡⋆•꒰]/.test(l),
  );

  const rawIntro = introCandidates.join(' ').trim() || fallbackIntro || '';

  const descBenefits = extractInlineBenefits(cleanDesc);
  const commentBenefits = extractCommentBenefits(pinnedComment);

  // Prefer pinned comment benefits when video explicitly places benefits in comments or has < 3 inline benefits
  const mentionsCommentBenefits =
    /benefit list in comments|posted in the comment|full affirmation list/i.test(cleanDesc);
  const benefits =
    descBenefits.length >= 3 && !mentionsCommentBenefits
      ? descBenefits
      : commentBenefits.length > 0
        ? commentBenefits
        : descBenefits.length > 0
          ? descBenefits
          : rawIntro
            ? rawIntro
                .split(/(?<=[.!?])\s+/)
                .map((s) => s.replace(/౨ৎ/g, '').trim())
                .filter((s) => s.length >= 12)
                .map((s) => s.slice(0, 240))
                .slice(0, 8)
            : [`${title.toLowerCase()} subliminal audio from @sweetenershops.`];

  const finalBenefits =
    benefits.length > 0
      ? benefits.slice(0, 20)
      : [`${title.toLowerCase()} subliminal audio from @sweetenershops.`];

  const taglineSource = rawIntro || finalBenefits[0] || `${title.toLowerCase()} subliminal release.`;
  const tagline =
    trimAtSentenceOrWord(taglineSource, 240) ||
    `${title.slice(0, 120)} subliminal release.`.slice(0, 240);

  const affirmations = finalBenefits
    .map((b) => benefitToAffirmation(b))
    .filter(Boolean)
    .slice(0, 60);

  return {
    tagline,
    benefits: finalBenefits,
    affirmations: affirmations.length > 0 ? affirmations : finalBenefits,
    audioNote: resolveAudioNote(title, cleanDesc),
  };
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal, headers });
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
        descriptionCache.set(youtubeId, cleanSourceText(rawDesc));
      }
      map.set(youtubeId, {
        youtubeId,
        title: rawTitle,
        rawDesc: cleanSourceText(rawDesc),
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

async function fetchPinnedCommentFromWatchHtml(html: string): Promise<string> {
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  if (!apiKey) return '';
  const tokens = [...html.matchAll(/"continuationCommand":\{"token":"([^"]+)"/g)].map(
    (m) => m[1],
  );
  if (tokens.length === 0) return '';

  for (const token of tokens.slice(-3)) {
    try {
      const res = await fetchWithTimeout(
        `https://www.youtube.com/youtubei/v1/next?key=${encodeURIComponent(apiKey)}`,
        {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; sweetener-subliminals/1.0)',
        },
        {
          method: 'POST',
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: '2.20241201.00.00',
              },
            },
            continuation: token,
          }),
        },
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        frameworkUpdates?: {
          entityBatchUpdate?: {
            mutations?: Array<{
              payload?: {
                commentEntityPayload?: {
                  properties?: {
                    content?: { content?: string };
                  };
                };
              };
            }>;
          };
        };
      };
      const mutations = json.frameworkUpdates?.entityBatchUpdate?.mutations || [];
      for (const mut of mutations) {
        const txt = mut.payload?.commentEntityPayload?.properties?.content?.content;
        if (txt && /the\s+benefits|with this subliminal|✦|꒰১/i.test(txt)) {
          return cleanSourceText(txt);
        }
      }
    } catch {
      // Try next continuation token
    }
  }
  return '';
}

async function fetchWatchDetails(youtubeId: string, needPinnedComment: boolean): Promise<void> {
  if (!VIDEO_ID_RE.test(youtubeId)) return;

  try {
    const response = await fetchWithTimeout(`https://www.youtube.com/watch?v=${youtubeId}`, {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent': 'Mozilla/5.0 (compatible; sweetener-subliminals/1.0)',
    });
    if (!response.ok) return;
    const html = await response.text();

    let desc = descriptionCache.get(youtubeId) || '';
    if (!desc) {
      const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
      if (match) {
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
        const rawDesc =
          items.find((i) => i.expandableVideoDescriptionBodyRenderer)
            ?.expandableVideoDescriptionBodyRenderer?.attributedDescriptionBodyText?.content || '';
        if (rawDesc) {
          desc = cleanSourceText(rawDesc);
          descriptionCache.set(youtubeId, desc);
        }
      }
    }

    const shouldFetchComment =
      needPinnedComment ||
      (/benefit list in comments|posted in the comment|new formula/i.test(desc) &&
        !pinnedCommentCache.has(youtubeId));

    if (shouldFetchComment && !pinnedCommentCache.has(youtubeId)) {
      const comment = await fetchPinnedCommentFromWatchHtml(html);
      pinnedCommentCache.set(youtubeId, comment);
    }
  } catch {
    // Non-blocking fallback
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

  // Hydrate missing descriptions and pinned comments for videos whose benefits live in comments
  const watchTargets = orderedStubs
    .map((s) => {
      const rssDesc = rssMap.get(s.youtubeId)?.rawDesc || descriptionCache.get(s.youtubeId) || '';
      const needsDesc = !rssDesc;
      const needsComment =
        !pinnedCommentCache.has(s.youtubeId) &&
        (/benefit list in comments|full affirmation list|new formula/i.test(
          `${s.title} ${rssDesc}`,
        ) ||
          (rssDesc.length > 0 && extractInlineBenefits(rssDesc).length < 3));
      return { youtubeId: s.youtubeId, needsDesc, needsComment };
    })
    .filter((t) => t.needsDesc || t.needsComment);

  for (let i = 0; i < watchTargets.length; i += 4) {
    const batch = watchTargets.slice(i, i + 4);
    await Promise.all(
      batch.map((t) => fetchWatchDetails(t.youtubeId, t.needsComment)),
    );
  }

  const usedSlugs = new Set<string>();
  const items: YouTubeSyncedSubliminal[] = [];

  for (const stub of orderedStubs) {
    const rss = rssMap.get(stub.youtubeId);
    const title = ((stub.title || rss?.title || 'untitled release').trim()).slice(0, 120);
    const rawDesc = rss?.rawDesc || descriptionCache.get(stub.youtubeId) || '';
    const pinnedComment = pinnedCommentCache.get(stub.youtubeId) || '';
    const publishedAt = rss?.publishedAt || '';
    const thumbnailUrl = (
      rss?.thumbnailUrl ||
      stub.thumbnailUrl ||
      `https://i.ytimg.com/vi/${stub.youtubeId}/hqdefault.jpg`
    ).slice(0, 400);

    let slug = makeSlug(title, stub.youtubeId);
    if (usedSlugs.has(slug)) {
      slug = `${slug.slice(0, 95)}-${stub.youtubeId.toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(
        0,
        120,
      );
    }
    usedSlugs.add(slug);

    const parsed = parseDescription(title, rawDesc, pinnedComment);
    const category = inferCategory(title, parsed.tagline, `${rawDesc}\n${pinnedComment}`);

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
