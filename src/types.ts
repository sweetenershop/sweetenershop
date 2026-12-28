import type { Timestamp } from 'firebase/firestore';

export type AppView = 'library' | 'shop' | 'playlists' | 'journal' | 'results' | 'profile' | 'privacy';

export type SubliminalCategory = 'face' | 'body' | 'mindset' | 'boosters';
export type FeedCategory = 'general' | SubliminalCategory;
export type PackageTier =
  | 'free'
  | 'standard'
  | 'express'
  | 'deluxe'
  | 'free topic'
  | 'single focus'
  | 'deluxe bundle'
  | 'whispered solo';

export function isFreePackageTier(tier: PackageTier): boolean {
  return tier === 'free' || tier === 'free topic';
}
export type AudioLayerPreset = 'brown noise' | 'soft rain' | 'ambient music' | 'other';
export type AudioLayer = string;
export type AffirmationPerspective = 'i am' | 'you are' | 'mixed';
export type RequestStatus = 'pending' | 'scripting' | 'layering' | 'delivered' | 'cancelled';
export type JournalCategory = 'scripting' | 'gratitude' | 'affirmations' | 'reflection';
export type VisionCategory = 'face' | 'body' | 'mindset' | 'lifestyle';

export const ADMIN_EMAIL = 'ariana.zamora1999@gmail.com';
export const CONTACT_EMAIL = 'sweetenershopofficial@gmail.com';
export const CREATOR_HANDLE = 'sweetenershop';
export const VERIFIED_FOLLOWERS_THRESHOLD = 1000;
export const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@sweetenershops';
export const INSTAGRAM_PROFILE_URL = 'https://www.instagram.com/sweetenershops/';

export const FIELD_LIMITS = {
  subliminalTitle: 120,
  subliminalSlug: 120,
  durationLabel: 20,
  youtubeUrl: 300,
  youtubeId: 32,
  thumbnailUrl: 400,
  tagline: 240,
  audioNote: 200,
  maxBenefits: 20,
  maxAffirmations: 60,
  displayName: 80,
  topic: 140,
  audioLayer: 100,
  details: 1500,
  creatorNote: 600,
  deliveryUrl: 300,
  paymentReference: 160,
  paypalUrl: 300,
  alias: 60,
  handle: 30,
  bio: 240,
  websiteUrl: 200,
  commentBody: 600,
  directMessageBody: 1000,
  directMessagePreview: 300,
  timeframe: 60,
  story: 1200,
  maxHashtags: 10,
  hashtagMaxLen: 30,
  playlistName: 80,
  playlistDescription: 240,
  maxPlaylistTracks: 50,
  intention: 240,
  journalTitle: 120,
  journalMood: 40,
  journalBody: 4000,
  journalMaxPhotos: 4,
  journalPhotoUrlMax: 500,
  journalPhotoDataMax: 200000,
  visionCaption: 100,
  visionIntention: 320,
  visionImageUrl: 500,
  visionGroupName: 60,
  glowUpTitle: 120,
  glowUpFeeling: 40,
  glowUpNote: 1500,
  reminderNote: 200,
  moderationReason: 300,
  moderationNote: 400,
  moderationSnapshot: 1200,
  creatorRequestName: 80,
  creatorRequestHandle: 60,
  creatorRequestUrl: 300,
  creatorRequestNote: 240,
} as const;

export const SUBLIMINAL_CATEGORIES: SubliminalCategory[] = [
  'face',
  'body',
  'mindset',
  'boosters',
];

export const FEED_CATEGORIES: FeedCategory[] = [
  'general',
  'face',
  'body',
  'mindset',
  'boosters',
];

export const JOURNAL_CATEGORIES: JournalCategory[] = [
  'scripting',
  'gratitude',
  'affirmations',
  'reflection',
];

export const VISION_CATEGORIES: VisionCategory[] = [
  'face',
  'body',
  'mindset',
  'lifestyle',
];

export const PACKAGE_OPTIONS: {
  id: PackageTier;
  title: string;
  priceUsd: number;
  summary: string;
  turnaround: string;
  releaseLabel: string;
  availabilityLabel: string;
  features: string[];
}[] = [
  {
    id: 'free',
    title: 'free',
    priceUsd: 0,
    summary: 'pick a topic for a public youtube upload — no audio bed or affirmation choice.',
    turnaround: 'up to a week',
    releaseLabel: 'posted on youtube channel',
    availabilityLabel: 'public for everyone',
    features: [
      'no fee',
      'will be posted on the youtube channel',
      'takes up to a week to get',
      'able to pick a subliminal topic',
      'no audio bed choice or affirmation choice',
    ],
  },
  {
    id: 'standard',
    title: 'standard',
    priceUsd: 5,
    summary: 'private custom track with your topic, audio bed, and affirmations.',
    turnaround: '3–5 days',
    releaseLabel: 'not posted on youtube',
    availabilityLabel: 'available to others for $5',
    features: [
      '$5',
      "won't be posted on youtube channel",
      'will be available for others to purchase for $5 as well',
      '3–5 days to get',
      'pick topic, audio bed & affirmations',
    ],
  },
  {
    id: 'express',
    title: 'express',
    priceUsd: 10,
    summary: 'priority 1-day custom track with your topic, audio bed, and affirmations.',
    turnaround: '1 day',
    releaseLabel: 'not posted on youtube',
    availabilityLabel: 'available to others for $10',
    features: [
      '$10',
      "won't be posted on youtube channel",
      'will be available for others to purchase for $10 as well',
      '1 day to get',
      'pick topic, audio bed & affirmations',
    ],
  },
  {
    id: 'deluxe',
    title: 'deluxe',
    priceUsd: 15,
    summary: 'exclusive custom track delivered in 12–24 hours, made just for you.',
    turnaround: '12–24 hours',
    releaseLabel: 'not posted on youtube',
    availabilityLabel: 'exclusive — not sold to others',
    features: [
      '$15',
      "won't be posted on youtube channel",
      "won't be available for others to purchase",
      '12–24 hours to get',
      'pick topic, audio bed & affirmations',
    ],
  },
];

export const AUDIO_LAYERS: { id: AudioLayerPreset; label: string; note: string }[] = [
  { id: 'brown noise', label: 'brown noise', note: 'deep velvety hush ideal for study or rest' },
  { id: 'soft rain', label: 'soft rain', note: 'gentle windowpane rain for sleep looping' },
  { id: 'ambient music', label: 'ambient music', note: 'soft ethereal pads and dreamy background warmth' },
  { id: 'other', label: 'other (write your own)', note: 'type your own soundscape, song vibe, or noise bed' },
];

export const PERSPECTIVES: { id: AffirmationPerspective; label: string; example: string }[] = [
  { id: 'i am', label: 'i am (first person)', example: '"i am effortlessly radiant and completely at peace"' },
  { id: 'you are', label: 'you are (second person)', example: '"you are naturally magnetic, gentle, and glowing"' },
  { id: 'mixed', label: 'mixed blend', example: 'blends both perspectives for gentle subconscious ease' },
];

export interface Subliminal {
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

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

export interface SavedTrack {
  id: string;
  ownerId: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type CreatorRequestStatus = 'requested' | 'added' | 'declined';

export interface CreatorRequest {
  id: string;
  ownerId: string;
  creatorName: string;
  youtubeHandle: string;
  youtubeUrl: string;
  note: string;
  status: CreatorRequestStatus;
  votesCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function isValidOptionalYouTubeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > FIELD_LIMITS.creatorRequestUrl) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (host === 'youtube.com' ||
        host === 'www.youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'youtu.be')
    );
  } catch {
    return false;
  }
}

export interface CustomRequest {
  id: string;
  ownerId: string;
  displayName: string;
  topic: string;
  packageTier: PackageTier;
  priceUsd: number;
  audioLayer: AudioLayer;
  perspective: AffirmationPerspective;
  details: string;
  status: RequestStatus;
  creatorNote: string;
  deliveryUrl: string;
  paymentReference?: string;
  paymentVerified?: boolean;
  rewardMonthKey?: string;
  isPrizeRedemption?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MonthlyWinner {
  id: string;
  monthKey: string;
  winnerUid: string;
  winnerDisplayName: string;
  winnerHandle: string;
  totalListens: number;
  prizeTier: 'express';
  redeemed: boolean;
  redeemedRequestId: string;
  awardedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthKeyLabel(monthKey: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toLowerCase();
}

export function getNextMonthlyPrizeCountdown(now: Date = new Date()): {
  daysLeft: number;
  nextDateLabel: string;
} {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nextFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const daysLeft = Math.max(
    1,
    Math.round((nextFirst.getTime() - startOfToday.getTime()) / 86_400_000),
  );
  const nextDateLabel = nextFirst
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    .toLowerCase();
  return { daysLeft, nextDateLabel };
}

export interface ShopPayPalSettings {
  paypalMeUrl: string;
  singleFocusUrl: string;
  whisperedSoloUrl: string;
  deluxeBundleUrl: string;
  updatedAt?: Timestamp | null;
}

export const EMPTY_PAYPAL_SETTINGS: ShopPayPalSettings = {
  paypalMeUrl: 'https://paypal.me/sweetenershops',
  singleFocusUrl: '',
  whisperedSoloUrl: '',
  deluxeBundleUrl: '',
};

export function isValidPayPalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (host === 'paypal.me' || host === 'www.paypal.me' || host === 'www.paypal.com')
    );
  } catch {
    return false;
  }
}

export function normalizePayPalMeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  if (/^[a-zA-Z0-9._-]+$/.test(withoutAt)) {
    return `https://paypal.me/${withoutAt}`;
  }
  const withScheme = withoutAt.startsWith('http://') || withoutAt.startsWith('https://')
    ? withoutAt
    : `https://${withoutAt}`;
  try {
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase();
    if (host === 'paypal.me' || host === 'www.paypal.me') {
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (!cleanPath || cleanPath === '/') return '';
      return `https://paypal.me${cleanPath}`;
    }
    if (host === 'www.paypal.com' && parsed.pathname.toLowerCase().startsWith('/paypalme/')) {
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      return `https://www.paypal.com${cleanPath}`;
    }
  } catch {
    return '';
  }
  return '';
}

export function getPayPalCheckoutUrl(
  settings: ShopPayPalSettings,
  tier: PackageTier,
  priceUsd: number,
): string {
  if (isFreePackageTier(tier) || priceUsd <= 0) return '';
  if (
    (tier === 'standard' || tier === 'single focus') &&
    settings.singleFocusUrl &&
    isValidPayPalUrl(settings.singleFocusUrl)
  ) {
    return settings.singleFocusUrl;
  }
  if (
    (tier === 'express' || tier === 'whispered solo') &&
    settings.whisperedSoloUrl &&
    isValidPayPalUrl(settings.whisperedSoloUrl)
  ) {
    return settings.whisperedSoloUrl;
  }
  if (
    (tier === 'deluxe' || tier === 'deluxe bundle') &&
    settings.deluxeBundleUrl &&
    isValidPayPalUrl(settings.deluxeBundleUrl)
  ) {
    return settings.deluxeBundleUrl;
  }
  const base = normalizePayPalMeUrl(settings.paypalMeUrl);
  if (!base) return '';
  if (base.includes('paypal.me/')) {
    return `${base.replace(/\/+$/, '')}/${priceUsd}USD`;
  }
  return `${base.replace(/\/+$/, '')}/${priceUsd}USD`;
}

export function getOrderRefCode(requestId: string): string {
  const clean = requestId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
  return `SW-${clean || 'ORDER'}`;
}

export interface CommunityResult {
  id: string;
  ownerId: string;
  alias: string;
  authorHandle?: string;
  authorAvatarUrl?: string;
  subliminalTitle: string;
  category: FeedCategory;
  timeframe: string;
  story: string;
  hashtags?: string[];
  imageUrl?: string;
  likesCount?: number;
  approved: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ResultComment {
  id: string;
  ownerId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string;
  body: string;
  createdAt?: Timestamp | null;
}

export interface PublicProfile {
  ownerId: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  websiteUrl: string;
  followersCount?: number;
  totalListens?: number;
  listeningDaysCount?: number;
  isCreator?: boolean;
  deactivated?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function isCreatorProfile(
  profile?: Pick<PublicProfile, 'isCreator' | 'handle'> | null,
): boolean {
  if (!profile) return false;
  return profile.isCreator === true || profile.handle?.toLowerCase() === CREATOR_HANDLE;
}

export function isVerifiedProfile(
  profile?: Pick<PublicProfile, 'isCreator' | 'handle' | 'followersCount'> | null,
): boolean {
  if (!profile) return false;
  if (isCreatorProfile(profile)) return true;
  return (
    typeof profile.followersCount === 'number' &&
    profile.followersCount > VERIFIED_FOLLOWERS_THRESHOLD
  );
}

export type ListenRank = 1 | 2 | 3;

export interface LeaderboardEntry {
  uid: string;
  rank: ListenRank;
  totalListens: number;
  profile: PublicProfile;
}

export const LISTEN_RANK_META: Record<
  ListenRank,
  { tier: string; shortLabel: string; placeLabel: string; textClass: string }
> = {
  1: {
    tier: 'gold',
    shortLabel: '1st',
    placeLabel: '1st place · most listens',
    textClass: 'text-[#F3CF7A]',
  },
  2: {
    tier: 'silver',
    shortLabel: '2nd',
    placeLabel: '2nd place · most listens',
    textClass: 'text-[#D8DEE6]',
  },
  3: {
    tier: 'bronze',
    shortLabel: '3rd',
    placeLabel: '3rd place · most listens',
    textClass: 'text-[#E0A47A]',
  },
};

export function getTotalListens(listenCounts: Record<string, number>): number {
  let total = 0;
  for (const val of Object.values(listenCounts)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      total += Math.floor(val);
    }
  }
  return total;
}

export function getListeningDaysCount(logs: RoutineLog[]): number {
  const dates = new Set<string>();
  for (const log of logs) {
    if (isRoutineDayListened(log) && log.dateKey) {
      dates.add(log.dateKey);
    }
  }
  return dates.size;
}

export const LISTEN_MILESTONE_STEP = 500;
export const DAY_MILESTONE_BASE = [15, 30, 60, 90, 120, 180, 270, 365];

export function getEarnedListenMilestones(totalListens: number): number[] {
  const clean = Math.max(0, Math.floor(totalListens));
  const earned: number[] = [];
  for (let m = LISTEN_MILESTONE_STEP; m <= clean && earned.length < 100; m += LISTEN_MILESTONE_STEP) {
    earned.push(m);
  }
  return earned;
}

export function getNextListenMilestone(totalListens: number): number {
  const clean = Math.max(0, Math.floor(totalListens));
  return (Math.floor(clean / LISTEN_MILESTONE_STEP) + 1) * LISTEN_MILESTONE_STEP;
}

export function formatListenMilestoneShort(count: number): string {
  if (count >= 1000) {
    const k = count / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(count);
}

export function getEarnedDayMilestones(listeningDays: number): number[] {
  const clean = Math.max(0, Math.floor(listeningDays));
  const earned: number[] = [];
  for (const m of DAY_MILESTONE_BASE) {
    if (clean >= m) earned.push(m);
  }
  if (clean >= 450) {
    for (let m = 450; m <= clean && earned.length < 100; m += 90) {
      earned.push(m);
    }
  }
  return earned;
}

export function getNextDayMilestone(listeningDays: number): number {
  const clean = Math.max(0, Math.floor(listeningDays));
  for (const m of DAY_MILESTONE_BASE) {
    if (clean < m) return m;
  }
  if (clean < 450) return 450;
  return (Math.floor((clean - 450) / 90) + 1) * 90 + 450;
}

export function computeListenLeaderboard(profilesByUid: Record<string, PublicProfile>): {
  topThree: LeaderboardEntry[];
  rankByUid: Record<string, ListenRank>;
} {
  const candidates = Object.entries(profilesByUid)
    .filter(([, profile]) => {
      if (!profile || profile.deactivated || isCreatorProfile(profile)) return false;
      const count = typeof profile.totalListens === 'number' ? profile.totalListens : 0;
      return count > 0;
    })
    .map(([uid, profile]) => ({
      uid,
      profile,
      totalListens: Math.floor(profile.totalListens ?? 0),
      createdMs:
        profile.createdAt && typeof profile.createdAt.toMillis === 'function'
          ? profile.createdAt.toMillis()
          : Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => {
      if (b.totalListens !== a.totalListens) return b.totalListens - a.totalListens;
      if (a.createdMs !== b.createdMs) return a.createdMs - b.createdMs;
      return a.uid.localeCompare(b.uid);
    })
    .slice(0, 3);

  const topThree: LeaderboardEntry[] = candidates.map((item, idx) => ({
    uid: item.uid,
    rank: (idx + 1) as ListenRank,
    totalListens: item.totalListens,
    profile: item.profile,
  }));

  const rankByUid: Record<string, ListenRank> = {};
  for (const entry of topThree) {
    rankByUid[entry.uid] = entry.rank;
  }

  return { topThree, rankByUid };
}

export interface FullLeaderboardEntry {
  uid: string;
  position: number;
  medalRank?: ListenRank;
  totalListens: number;
  profile: PublicProfile;
}

export function computeFullListenLeaderboard(
  profilesByUid: Record<string, PublicProfile>,
): FullLeaderboardEntry[] {
  const sorted = Object.entries(profilesByUid)
    .filter(([, profile]) => Boolean(profile) && !profile.deactivated)
    .map(([uid, profile]) => ({
      uid,
      profile,
      totalListens: Math.max(0, Math.floor(typeof profile.totalListens === 'number' ? profile.totalListens : 0)),
      createdMs:
        profile.createdAt && typeof profile.createdAt.toMillis === 'function'
          ? profile.createdAt.toMillis()
          : Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => {
      if (b.totalListens !== a.totalListens) return b.totalListens - a.totalListens;
      if (a.createdMs !== b.createdMs) return a.createdMs - b.createdMs;
      return a.uid.localeCompare(b.uid);
    });

  let eligibleMedalCounter = 0;
  return sorted.map((item, idx) => {
    const eligible = !isCreatorProfile(item.profile) && item.totalListens > 0;
    let medalRank: ListenRank | undefined;
    if (eligible && eligibleMedalCounter < 3) {
      eligibleMedalCounter += 1;
      medalRank = eligibleMedalCounter as ListenRank;
    }
    return {
      uid: item.uid,
      position: idx + 1,
      medalRank,
      totalListens: item.totalListens,
      profile: item.profile,
    };
  });
}

export interface FollowEdge {
  id: string;
  ownerId: string;
  targetUid?: string;
  createdAt?: Timestamp | null;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  lastMessageText: string;
  lastSenderId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  body: string;
  createdAt?: Timestamp | null;
}

export function getConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export type ModerationReason =
  | 'links_or_spam'
  | 'harassment_or_harm'
  | 'explicit_content'
  | 'medical_claims'
  | 'privacy_or_doxxing'
  | 'impersonation'
  | 'other';

export type ModerationReportStatus =
  | 'open'
  | 'dismissed'
  | 'content_removed'
  | 'user_removed';

export type ModerationTargetType = 'post' | 'reply' | 'direct_message';
export type ModeratedUserStatus = 'suspended' | 'removed';

export const MODERATION_REASON_LABELS: Record<ModerationReason, string> = {
  links_or_spam: 'external links or spam',
  harassment_or_harm: 'harassment, hate, or harm',
  explicit_content: 'explicit / nsfw content',
  medical_claims: 'medical diagnosis or unsafe claims',
  privacy_or_doxxing: 'private info or doxxing',
  impersonation: 'impersonation or fake claims',
  other: 'other rule violation',
};

export interface ModeratedUser {
  id: string;
  ownerId: string;
  status: ModeratedUserStatus;
  reason: string;
  updatedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterLabel: string;
  source: 'user_report' | 'auto_filter';
  targetType: ModerationTargetType;
  targetId: string;
  parentId: string;
  targetAuthorId: string;
  targetAuthorLabel: string;
  contentSnapshot: string;
  reason: ModerationReason;
  note: string;
  status: ModerationReportStatus;
  resolutionNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ModerationCheckResult {
  allowed: boolean;
  reason?: ModerationReason;
  message?: string;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  subliminalIds: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RoutineLog {
  id: string;
  ownerId: string;
  dateKey: string;
  completedIds: string[];
  hydrated: boolean;
  listened?: boolean;
  intention: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  title: string;
  category: JournalCategory;
  mood: string;
  entryDate: string;
  body: string;
  photoUrls?: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VisionItem {
  id: string;
  ownerId: string;
  caption: string;
  intention: string;
  category: VisionCategory;
  imageUrl: string;
  groupName?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PinterestBoard {
  id: string;
  name: string;
  description: string;
  pinCount: number;
  coverUrl: string;
  privacy?: 'PUBLIC' | 'SECRET' | 'PROTECTED';
}

export interface PinterestPin {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  boardId: string;
  link: string;
}

export interface GlowUpLog {
  id: string;
  ownerId: string;
  title: string;
  category: SubliminalCategory;
  entryDate: string;
  feeling: string;
  milestoneNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PrivateProfile {
  ownerId: string;
  displayName: string;
  email: string;
  dailyGoalMinutes: number;
  reminderNote: string;
  dailySubliminalIds?: string[];
  listenCounts?: Record<string, number>;
  privacyPolicyAccepted?: boolean;
  privacyPolicyAcceptedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'error';
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, FIELD_LIMITS.subliminalSlug);
  return cleaned || 'subliminal-track';
}

export function extractYouTubeId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const candidate = parsed.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = parsed.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (match) return match[1];
    }
  } catch {
    return '';
  }
  return '';
}

export function isValidSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  );
}

export function isValidJournalPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('https://') && trimmed.length <= FIELD_LIMITS.journalPhotoUrlMax) {
    try {
      return new URL(trimmed).protocol === 'https:';
    } catch {
      return false;
    }
  }
  return (
    trimmed.length <= FIELD_LIMITS.journalPhotoDataMax &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  );
}

export function isRoutineDayListened(log: RoutineLog): boolean {
  if (typeof log.listened === 'boolean') {
    return log.listened;
  }
  return log.completedIds.length > 0;
}

export function computeStreak(logs: RoutineLog[]): number {
  const activeDates = new Set(
    logs.filter((l) => isRoutineDayListened(l) || l.hydrated).map((l) => l.dateKey),
  );
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  const todayKey = formatDateKey(cursor);
  if (!activeDates.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(formatDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatJoinedMonthYear(
  createdAt?: Timestamp | null,
  fallbackIso?: string | null,
): string {
  let date: Date | null = null;
  if (createdAt && typeof createdAt.toDate === 'function') {
    date = createdAt.toDate();
  } else if (fallbackIso) {
    const parsed = new Date(fallbackIso);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    })
    .toLowerCase();
}

export function formatHandle(input: string, fallbackSuffix = ''): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._]/g, '');
  if (cleaned.length >= 2) {
    return cleaned.slice(0, FIELD_LIMITS.handle);
  }
  const suffix = fallbackSuffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'user';
  return `sweetener.${suffix}`.slice(0, FIELD_LIMITS.handle);
}

export function formatReadableDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).toLowerCase();
}

export function normalizeHashtag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, FIELD_LIMITS.hashtagMaxLen);
}

export function extractInlineHashtags(text: string): string[] {
  const matches = text.match(/(?:^|\s)#([a-zA-Z0-9_]{1,30})/g);
  if (!matches) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const m of matches) {
    const clean = normalizeHashtag(m);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
      if (result.length >= FIELD_LIMITS.maxHashtags) break;
    }
  }
  return result;
}

export function mergePostHashtags(story: string, explicitInput = ''): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of extractInlineHashtags(story)) {
    if (!seen.has(tag)) {
      seen.add(tag);
      result.push(tag);
    }
  }

  const tokens = explicitInput.split(/[\s,]+/);
  for (const raw of tokens) {
    if (result.length >= FIELD_LIMITS.maxHashtags) break;
    const clean = normalizeHashtag(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }

  return result.slice(0, FIELD_LIMITS.maxHashtags);
}

export function getPostHashtags(post: Pick<CommunityResult, 'hashtags' | 'story'>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  if (Array.isArray(post.hashtags)) {
    for (const raw of post.hashtags) {
      const clean = normalizeHashtag(String(raw || ''));
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        result.push(clean);
      }
    }
  }

  for (const tag of extractInlineHashtags(post.story || '')) {
    if (!seen.has(tag)) {
      seen.add(tag);
      result.push(tag);
    }
  }

  return result.slice(0, FIELD_LIMITS.maxHashtags);
}
