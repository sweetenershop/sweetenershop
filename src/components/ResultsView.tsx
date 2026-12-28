import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  LayoutList,
  MessageSquare,
  NotebookPen,
  Pencil,
  Plus,
  Send,
  ThumbsUp,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  computeListenLeaderboard,
  FEED_CATEGORIES,
  FIELD_LIMITS,
  formatMonthKeyLabel,
  formatReadableDate,
  getNextMonthlyPrizeCountdown,
  getPostHashtags,
  getTodayDateKey,
  isCreatorProfile,
  isValidJournalPhotoUrl,
  isVerifiedProfile,
  LISTEN_RANK_META,
  SUBLIMINAL_CATEGORIES,
  type CommunityResult,
  type FeedCategory,
  type GlowUpLog,
  type ModeratedUser,
  type MonthlyWinner,
  type PublicProfile,
  type ResultComment,
  type Subliminal,
  type SubliminalCategory,
} from '../types';
import { CommunitySearchBar } from './CommunitySearchBar';
import { FeedPostModal } from './FeedPostModal';
import { HashtagStory } from './HashtagText';
import { LeaderboardModal } from './LeaderboardModal';
import { RankedAvatar } from './RankedAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import type { ReportTarget } from './ReportModal';

interface ResultsViewProps {
  isSignedIn: boolean;
  currentUid: string | null;
  currentProfile: PublicProfile | null;
  moderationStatus?: ModeratedUser | null;
  profilesByUid: Record<string, PublicProfile>;
  monthlyWinners?: MonthlyWinner[];
  subliminals: Subliminal[];
  communityResults: CommunityResult[];
  activeTab: 'feed' | 'personal';
  onChangeTab: (tab: 'feed' | 'personal') => void;
  activeHashtag: string | null;
  onSelectHashtag: (tag: string | null) => void;
  activeSearchQuery: string | null;
  onSelectSearchQuery: (query: string | null) => void;
  likedResultIds: Set<string>;
  commentsByResultId: Record<string, ResultComment[]>;
  loadingCommentsIds: Set<string>;
  glowUpLogs: GlowUpLog[];
  onRequireSignIn: () => void;
  onShareResult: (payload: {
    alias: string;
    authorHandle: string;
    authorAvatarUrl: string;
    subliminalTitle: string;
    category: FeedCategory;
    timeframe: string;
    story: string;
    imageUrl: string;
    hashtags: string[];
  }) => Promise<boolean>;
  onUpdateResult?: (
    resultId: string,
    payload: {
      alias: string;
      authorHandle: string;
      authorAvatarUrl: string;
      subliminalTitle: string;
      category: FeedCategory;
      timeframe: string;
      story: string;
      imageUrl: string;
      hashtags: string[];
    },
  ) => Promise<boolean>;
  onDeleteResult: (resultId: string) => Promise<void>;
  onToggleLikeResult: (result: CommunityResult) => Promise<void>;
  onLoadComments: (resultId: string) => Promise<void>;
  onAddComment: (resultId: string, body: string) => Promise<boolean>;
  onDeleteComment: (resultId: string, commentId: string) => Promise<void>;
  onReportTarget?: (target: ReportTarget) => void;
  onOpenUserProfile: (targetUid: string) => void;
  onCreateGlowUpLog: (payload: {
    title: string;
    category: SubliminalCategory;
    entryDate: string;
    feeling: string;
    milestoneNote: string;
  }) => Promise<void>;
  onDeleteGlowUpLog: (logId: string) => Promise<void>;
}

type FeedTab = 'feed' | 'personal';

function formatRelativePostTime(timestamp: CommunityResult['createdAt']): string {
  if (!timestamp || typeof timestamp.toMillis !== 'function') return 'just now';
  const diffMs = Math.max(0, Date.now() - timestamp.toMillis());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const d = new Date(timestamp.toMillis());
  return d
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .toLowerCase();
}

function FeedRulesContent() {
  return (
    <div className="divide-y divide-[#2A2E2B] text-xs leading-relaxed">
      <section className="pb-4 space-y-2">
        <h3 className="text-xs font-medium text-[#D6A586]">01. what is allowed</h3>
        <ul className="space-y-1.5 text-[#E8DCE0]/88">
          <li>
            – honest progress updates, mirror moments, mindset shifts, and daily thoughts (with or
            without a specific subliminal).
          </li>
          <li>
            – your own personal photos, clean #hashtags, and thoughtful, supportive replies.
          </li>
          <li>– genuine questions about listening habits, consistency, or layering.</li>
        </ul>
      </section>

      <section className="py-4 space-y-2">
        <h3 className="text-xs font-medium text-[#D6A586]">02. what is not allowed</h3>
        <ul className="space-y-1.5 text-[#C7B6D4]">
          <li>
            – external links, promo codes, affiliate spam, or advertising outside shops and
            channels.
          </li>
          <li>– harassment, bullying, hate speech, body-shaming, or dismissing others’ journeys.</li>
          <li>
            – explicit or nsfw imagery, graphic content, medical advice, or diagnosing conditions.
          </li>
          <li>
            – impersonation, manipulated fake result claims, or sharing anyone’s private info or
            photos without consent.
          </li>
        </ul>
      </section>

      <section className="pt-4 space-y-2">
        <h3 className="text-xs font-medium text-[#D6A586]">03. post &amp; user removal</h3>
        <ul className="space-y-1.5 text-[#C7B6D4]">
          <li>
            <span className="text-[#E8DCE0]">post removal:</span> posts or replies containing
            links, spam, harassment, explicit media, or harmful medical claims may be removed
            without notice.
          </li>
          <li>
            <span className="text-[#E8DCE0]">user removal:</span> hate speech, doxxing,
            impersonation, abusive direct messages, or repeated rule violations can result in
            permanent removal from the feed and community.
          </li>
        </ul>
      </section>
    </div>
  );
}

export function ResultsView({
  isSignedIn,
  currentUid,
  currentProfile,
  moderationStatus = null,
  profilesByUid,
  monthlyWinners = [],
  subliminals,
  communityResults,
  activeTab,
  onChangeTab,
  activeHashtag,
  onSelectHashtag,
  activeSearchQuery,
  onSelectSearchQuery,
  likedResultIds,
  commentsByResultId,
  loadingCommentsIds,
  glowUpLogs,
  onRequireSignIn,
  onShareResult,
  onUpdateResult,
  onDeleteResult,
  onToggleLikeResult,
  onLoadComments,
  onAddComment,
  onDeleteComment,
  onReportTarget,
  onOpenUserProfile,
  onCreateGlowUpLog,
  onDeleteGlowUpLog,
}: ResultsViewProps) {
  const tab: FeedTab = activeTab;
  const [filterCat, setFilterCat] = useState<'all' | FeedCategory>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CommunityResult | null>(null);
  const [mobileRulesOpen, setMobileRulesOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  // Comments & lightbox state
  const [expandedComments, setExpandedComments] = useState<Set<string>>(() => new Set());
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [postingCommentId, setPostingCommentId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // Personal log form
  const [logTitle, setLogTitle] = useState('');
  const [logCat, setLogCat] = useState<SubliminalCategory>('face');
  const [logDate, setLogDate] = useState(getTodayDateKey());
  const [logFeeling, setLogFeeling] = useState('');
  const [logNote, setLogNote] = useState('');
  const [savingLog, setSavingLog] = useState(false);

  useEffect(() => {
    if (activeHashtag || activeSearchQuery) {
      onChangeTab('feed');
    }
  }, [activeHashtag, activeSearchQuery, onChangeTab]);

  const popularHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    communityResults.forEach((item) => {
      getPostHashtags(item).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [communityResults]);

  const visibleResults = useMemo(() => {
    const needle = activeSearchQuery?.trim().toLowerCase() || '';
    return communityResults.filter((item) => {
      if (item.ownerId && profilesByUid[item.ownerId]?.deactivated) return false;
      if (filterCat !== 'all' && item.category !== filterCat) return false;
      const postTags = getPostHashtags(item);
      if (activeHashtag && !postTags.includes(activeHashtag)) return false;
      if (needle) {
        const haystack = [
          item.subliminalTitle,
          item.category,
          item.story,
          item.timeframe,
          item.alias,
          item.authorHandle || '',
          ...postTags.map((t) => `#${t}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [communityResults, profilesByUid, filterCat, activeHashtag, activeSearchQuery]);

  function toggleCommentsDrawer(resultId: string) {
    setExpandedComments((prev) => {
      const next = new Set(prev);
      if (next.has(resultId)) {
        next.delete(resultId);
      } else {
        next.add(resultId);
        void onLoadComments(resultId);
      }
      return next;
    });
  }

  async function handleSubmitComment(event: React.FormEvent, resultId: string) {
    event.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (moderationStatus) {
      return;
    }
    const text = (commentDrafts[resultId] || '').trim();
    if (!text || postingCommentId) return;
    setPostingCommentId(resultId);
    try {
      const added = await onAddComment(resultId, text.slice(0, FIELD_LIMITS.commentBody));
      if (added) {
        setCommentDrafts((prev) => ({ ...prev, [resultId]: '' }));
      }
    } finally {
      setPostingCommentId(null);
    }
  }

  async function handleAddLog(event: React.FormEvent) {
    event.preventDefault();
    if (!logTitle.trim() || !logNote.trim() || savingLog) return;
    setSavingLog(true);
    try {
      await onCreateGlowUpLog({
        title: logTitle.trim().slice(0, FIELD_LIMITS.glowUpTitle),
        category: logCat,
        entryDate: logDate,
        feeling: logFeeling.trim().slice(0, FIELD_LIMITS.glowUpFeeling),
        milestoneNote: logNote.trim().slice(0, FIELD_LIMITS.glowUpNote),
      });
      setLogTitle('');
      setLogFeeling('');
      setLogNote('');
    } finally {
      setSavingLog(false);
    }
  }

  return (
    <div className="min-h-full bg-[#161210] text-[#E8DCE0] pb-12 relative overflow-x-clip">
      {/* 90s / Y2K Disposable Film dreamy flash halation */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top_left,rgba(180,164,201,0.14),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(214,165,134,0.12),transparent_52%)]"
      />

      <div className="relative max-w-6xl mx-auto px-6 pt-6 space-y-6">
        <div className="flex flex-col items-center text-center gap-3 pb-5 border-b border-[#6F4B3B]/45">
          <p className="text-[12px] text-[#B4A4C9]">
            <span className="font-serif italic text-[20px] text-[#E8DCE0] mr-2">feed</span>
            let everyone know what&apos;s on your mind
          </p>
          <div className="w-full">
            <CommunitySearchBar
              profilesByUid={profilesByUid}
              communityResults={communityResults}
              subliminals={subliminals}
              activeTopicQuery={activeSearchQuery}
              onSelectUser={onOpenUserProfile}
              onSelectHashtag={(tag) => onSelectHashtag(tag)}
              onSelectTopic={(topicQuery) => onSelectSearchQuery(topicQuery || null)}
            />
          </div>
        </div>

        {tab === 'feed' ? (
          (() => {
            const { topThree, rankByUid } = computeListenLeaderboard(profilesByUid);
            const totalListenersCount = Object.values(profilesByUid).filter(
              (p) => Boolean(p) && !p.deactivated,
            ).length;
            const { daysLeft, nextDateLabel } = getNextMonthlyPrizeCountdown();
            const daysLeftLabel = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
            return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-8 space-y-6">
              {moderationStatus && (
                <div className="bg-[#1D1C1A] border border-[#D6A586]/65 rounded-sm px-4 py-3 text-xs space-y-1">
                  <p className="font-medium text-[#D6A586]">
                    your community access is restricted ({moderationStatus.status})
                  </p>
                  <p className="text-[#C7B6D4]">{moderationStatus.reason}</p>
                </div>
              )}

              {/* Mobile Top Listeners strip */}
              {totalListenersCount > 0 && (
                <section
                  aria-label="top listeners"
                  className="lg:hidden bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-4 space-y-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setLeaderboardOpen(true)}
                        className="font-serif text-lg text-[#E8DCE0] hover:text-[#D6A586] transition-colors cursor-pointer text-left"
                      >
                        top listeners
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeaderboardOpen(true)}
                        className="text-[11px] text-[#D6A586] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                      >
                        view all ({totalListenersCount})
                      </button>
                    </div>
                    <p className="text-[11px] text-[#F3CF7A]">
                      monthly 1st place prize: free express subliminal
                    </p>
                    <p className="text-[11px] text-[#E8DCE0]/85 tabular-nums">
                      {daysLeftLabel} · awarded {nextDateLabel}
                    </p>
                  </div>
                  {topThree.length === 0 ? (
                    <p className="text-xs text-[#C7B6D4] py-2">no ranked listeners yet.</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {topThree.map((entry) => {
                        const entryName = entry.profile.displayName || 'listener';
                        const entryAvatar =
                          entry.profile.avatarUrl && isValidJournalPhotoUrl(entry.profile.avatarUrl)
                            ? entry.profile.avatarUrl
                            : '';
                        const meta = LISTEN_RANK_META[entry.rank];
                        return (
                          <button
                            key={entry.uid}
                            type="button"
                            onClick={() => onOpenUserProfile(entry.uid)}
                            className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-xs hover:bg-[#2A2E2B]/70 transition-colors cursor-pointer min-w-0"
                          >
                            <RankedAvatar
                              src={entryAvatar}
                              alt={entryName}
                              initial={entryName.slice(0, 1).toLowerCase()}
                              rank={entry.rank}
                              size="card"
                            />
                            <p className="text-[11px] font-medium text-[#E8DCE0] inline-flex items-center justify-center gap-1 max-w-full">
                              <span className="truncate">
                                {entry.profile.handle ? `@${entry.profile.handle}` : entryName}
                              </span>
                              {isVerifiedProfile(entry.profile) && (
                                <VerifiedBadge
                                  kind={isCreatorProfile(entry.profile) ? 'creator' : 'verified'}
                                  size="xs"
                                />
                              )}
                            </p>
                            <p className={`text-[10px] tabular-nums ${meta.textClass}`}>
                              {entry.totalListens} {entry.totalListens === 1 ? 'listen' : 'listens'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {monthlyWinners[0] && (
                    <p className="text-[11px] text-[#C7B6D4] border-t border-[#2A2E2B] pt-2.5">
                      {formatMonthKeyLabel(monthlyWinners[0].monthKey)} winner:{' '}
                      <button
                        type="button"
                        onClick={() => onOpenUserProfile(monthlyWinners[0].winnerUid)}
                        className="text-[#F3CF7A] hover:underline underline-offset-4 cursor-pointer"
                      >
                        @{monthlyWinners[0].winnerHandle || monthlyWinners[0].winnerDisplayName}
                      </button>
                    </p>
                  )}
                </section>
              )}

              {/* Mobile inline rules disclosure */}
              <div className="lg:hidden bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm">
                <button
                  type="button"
                  onClick={() => setMobileRulesOpen((prev) => !prev)}
                  aria-expanded={mobileRulesOpen}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-serif text-base text-[#E8DCE0]">feed rules</span>
                    <span className="text-xs text-[#B4A4C9] ml-2">
                      allowed, disallowed &amp; removals
                    </span>
                  </div>
                  {mobileRulesOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#D6A586] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#C7B6D4] shrink-0" />
                  )}
                </button>
                {mobileRulesOpen && (
                  <div className="px-4 pb-5 pt-3 border-t border-[#2A2E2B] space-y-4">
                    <FeedRulesContent />
                  </div>
                )}
              </div>

            {/* Category filter bar & hashtag discovery */}
            <div className="space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#1D1C1A] border border-[#6F4B3B]/45 rounded-sm w-fit overflow-x-auto max-w-full">
                {(['all', ...FEED_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 rounded-xs cursor-pointer ${
                      filterCat === cat
                        ? 'bg-[#E8DCE0] text-[#161210] font-medium'
                        : 'text-[#C7B6D4] hover:text-[#D6A586]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {popularHashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  <span className="text-[#B4A4C9]">hashtags:</span>
                  {popularHashtags.map((tag) => {
                    const isActive = activeHashtag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => onSelectHashtag(isActive ? null : tag)}
                        className={`transition-colors hover:underline underline-offset-4 cursor-pointer ${
                          isActive
                            ? 'text-[#E8DCE0] font-medium underline'
                            : 'text-[#C7B6D4] hover:text-[#D6A586]'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeHashtag && (
                <div className="bg-[#1D1C1A] border border-[#6F4B3B]/55 rounded-sm px-4 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-serif text-lg text-[#D6A586] truncate">
                      #{activeHashtag}
                    </p>
                    <p className="text-xs text-[#C7B6D4] tabular-nums">
                      {visibleResults.length}{' '}
                      {visibleResults.length === 1 ? 'matching post' : 'matching posts'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectHashtag(null)}
                    className="text-xs text-[#E8DCE0] hover:text-[#D6A586] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    show all posts
                  </button>
                </div>
              )}

              {activeSearchQuery && (
                <div className="bg-[#1D1C1A] border border-[#6F4B3B]/55 rounded-sm px-4 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-serif text-lg text-[#D6A586] truncate">
                      topic: &ldquo;{activeSearchQuery}&rdquo;
                    </p>
                    <p className="text-xs text-[#C7B6D4] tabular-nums">
                      {visibleResults.length}{' '}
                      {visibleResults.length === 1 ? 'matching post' : 'matching posts'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectSearchQuery(null)}
                    className="text-xs text-[#E8DCE0] hover:text-[#D6A586] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    clear search
                  </button>
                </div>
              )}
            </div>

            {/* Feed stream */}
            {visibleResults.length === 0 ? (
              <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 text-center space-y-3">
                <p className="font-serif italic text-2xl text-[#E8DCE0]">
                  {activeHashtag
                    ? `no posts tagged #${activeHashtag} yet`
                    : activeSearchQuery
                      ? `no posts matching "${activeSearchQuery}" yet`
                      : 'be the first to post in the feed'}
                </p>
                <p className="text-xs text-[#C7B6D4]">
                  {activeHashtag
                    ? 'try clearing the hashtag filter or add this tag to a new post.'
                    : activeSearchQuery
                      ? 'try another topic keyword or clear the search filter.'
                      : 'use the + button below to share a thought, shift, or milestone — only your alias or profile appears publicly.'}
                </p>
                {(activeHashtag || activeSearchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeHashtag) onSelectHashtag(null);
                      if (activeSearchQuery) onSelectSearchQuery(null);
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                  >
                    show all posts
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {visibleResults.map((item) => {
                  const authorProfile = profilesByUid[item.ownerId];
                  const displayName = item.alias || authorProfile?.displayName || 'listener';
                  const displayHandle = item.authorHandle || authorProfile?.handle || '';
                  const avatarSrc =
                    item.authorAvatarUrl && isValidJournalPhotoUrl(item.authorAvatarUrl)
                      ? item.authorAvatarUrl
                      : authorProfile?.avatarUrl && isValidJournalPhotoUrl(authorProfile.avatarUrl)
                        ? authorProfile.avatarUrl
                        : '';
                  const isLiked = likedResultIds.has(item.id);
                  const likesCount = item.likesCount ?? 0;
                  const postComments = commentsByResultId[item.id] || [];
                  const isCommentsOpen = expandedComments.has(item.id);
                  const isCommentsLoading = loadingCommentsIds.has(item.id);
                  const metaLine = [item.category, item.timeframe].filter(Boolean).join(' · ');

                  return (
                    <article
                      key={item.id}
                      className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-5 sm:p-6 space-y-4"
                    >
                      {/* Author header */}
                      <div className="flex items-start justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => onOpenUserProfile(item.ownerId)}
                          className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
                        >
                          <RankedAvatar
                            src={avatarSrc}
                            alt={displayName}
                            initial={displayName.slice(0, 1).toLowerCase()}
                            rank={rankByUid[item.ownerId]}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-medium text-[#E8DCE0] group-hover:text-[#D6A586] group-hover:underline underline-offset-4 transition-colors">
                                {displayName}
                              </span>
                              {isVerifiedProfile({
                                isCreator: profilesByUid[item.ownerId]?.isCreator,
                                handle: displayHandle,
                                followersCount: profilesByUid[item.ownerId]?.followersCount,
                              }) && (
                                <VerifiedBadge
                                  kind={
                                    isCreatorProfile({
                                      isCreator: profilesByUid[item.ownerId]?.isCreator,
                                      handle: displayHandle,
                                    })
                                      ? 'creator'
                                      : 'verified'
                                  }
                                  size="xs"
                                />
                              )}
                              {rankByUid[item.ownerId] && (
                                <span
                                  className={`text-[10px] font-medium ${LISTEN_RANK_META[rankByUid[item.ownerId]].textClass}`}
                                >
                                  {LISTEN_RANK_META[rankByUid[item.ownerId]].shortLabel}
                                </span>
                              )}
                              {displayHandle && (
                                <span className="text-[#C7B6D4]">@{displayHandle}</span>
                              )}
                              <span className="text-[#6F4B3B]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-[#B4A4C9]">
                                {formatRelativePostTime(item.createdAt)}
                                {item.updatedAt &&
                                  item.createdAt &&
                                  typeof item.updatedAt.toMillis === 'function' &&
                                  typeof item.createdAt.toMillis === 'function' &&
                                  item.updatedAt.toMillis() - item.createdAt.toMillis() > 5000 && (
                                    <span className="text-[#B4A4C9]/75"> · edited</span>
                                  )}
                              </span>
                            </div>
                            {metaLine && (
                              <p className="text-xs text-[#D6A586] truncate mt-0.5">{metaLine}</p>
                            )}
                          </div>
                        </button>

                        {currentUid && item.ownerId === currentUid && (
                          <div className="flex items-center gap-1 shrink-0">
                            {onUpdateResult && (
                              <button
                                type="button"
                                onClick={() => setEditingPost(item)}
                                aria-label="edit feed post"
                                title="edit post"
                                className="p-1.5 text-[#B4A4C9] hover:text-[#D6A586] transition-colors cursor-pointer shrink-0"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onDeleteResult(item.id)}
                              aria-label="delete feed post"
                              title="delete post"
                              className="p-1.5 text-[#B4A4C9] hover:text-[#D6A586] transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Post content */}
                      <div className="space-y-2">
                        {item.subliminalTitle && (
                          <p className="font-serif text-xl text-[#E8DCE0] leading-snug">
                            {item.subliminalTitle}
                          </p>
                        )}
                        <HashtagStory
                          story={item.story}
                          hashtags={item.hashtags}
                          activeHashtag={activeHashtag}
                          onSelectHashtag={(tag) =>
                            onSelectHashtag(activeHashtag === tag ? null : tag)
                          }
                        />
                      </div>

                      {/* Optional attached image */}
                      {item.imageUrl && isValidJournalPhotoUrl(item.imageUrl) && (
                        <button
                          type="button"
                          onClick={() => setLightboxSrc(item.imageUrl || null)}
                          className="block w-full text-left film-photo-frame border border-[#6F4B3B]/55 rounded-xs cursor-pointer group"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.subliminalTitle || 'feed attachment'}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[16/10] object-cover contrast-[0.96] saturate-[0.93] group-hover:scale-[1.015] transition-transform duration-300"
                          />
                        </button>
                      )}

                      {/* Action row */}
                      <div className="flex items-center gap-6 pt-3 border-t border-[#2A2E2B] text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isSignedIn) {
                              onRequireSignIn();
                              return;
                            }
                            void onToggleLikeResult(item);
                          }}
                          className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                            isLiked
                              ? 'text-[#D6A586] font-medium'
                              : 'text-[#C7B6D4] hover:text-[#E8DCE0]'
                          }`}
                        >
                          <ThumbsUp
                            className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#D6A586]' : ''}`}
                          />
                          <span>{likesCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleCommentsDrawer(item.id)}
                          className="inline-flex items-center gap-1.5 text-[#C7B6D4] hover:text-[#E8DCE0] transition-colors cursor-pointer tabular-nums"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>
                            {isCommentsOpen
                              ? `hide replies (${postComments.length})`
                              : postComments.length > 0
                                ? `${postComments.length} replies`
                                : 'replies'}
                          </span>
                        </button>

                        {item.ownerId !== currentUid && onReportTarget && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isSignedIn) {
                                onRequireSignIn();
                                return;
                              }
                              onReportTarget({
                                targetType: 'post',
                                targetId: item.id,
                                parentId: '',
                                targetAuthorId: item.ownerId,
                                targetAuthorLabel: displayHandle
                                  ? `@${displayHandle}`
                                  : displayName,
                                contentSnapshot: [item.subliminalTitle, item.story]
                                  .filter(Boolean)
                                  .join(' — '),
                              });
                            }}
                            aria-label="report feed post"
                            title="report post"
                            className="ml-auto inline-flex items-center gap-1.5 text-[#B4A4C9] hover:text-[#D6A586] transition-colors cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>report</span>
                          </button>
                        )}
                      </div>

                      {/* Inline replies section */}
                      {isCommentsOpen && (
                        <div className="pt-3 border-t border-[#2A2E2B] space-y-4">
                          <form
                            onSubmit={(event) => void handleSubmitComment(event, item.id)}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={commentDrafts[item.id] || ''}
                              onChange={(event) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: event.target.value,
                                }))
                              }
                              maxLength={FIELD_LIMITS.commentBody}
                              placeholder={
                                isSignedIn ? 'add a kind reply...' : 'sign in to leave a reply...'
                              }
                              className="flex-1 px-3 py-1.5 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
                            />
                            <button
                              type="submit"
                              disabled={postingCommentId === item.id}
                              className="px-3.5 py-1.5 text-xs bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] disabled:opacity-40 inline-flex items-center gap-1 rounded-xs cursor-pointer font-medium whitespace-nowrap shrink-0"
                            >
                              <Send className="w-3 h-3" />
                              <span>{isSignedIn ? 'reply' : 'sign in'}</span>
                            </button>
                          </form>

                          {isCommentsLoading ? (
                            <p className="text-xs text-[#B4A4C9]">loading replies...</p>
                          ) : postComments.length === 0 ? (
                            <p className="text-xs text-[#B4A4C9]">no replies yet.</p>
                          ) : (
                            <div className="space-y-3">
                              {postComments.map((comment) => {
                                const cProfile = profilesByUid[comment.ownerId];
                                const cAvatar =
                                  comment.authorAvatarUrl &&
                                  isValidJournalPhotoUrl(comment.authorAvatarUrl)
                                    ? comment.authorAvatarUrl
                                    : cProfile?.avatarUrl &&
                                        isValidJournalPhotoUrl(cProfile.avatarUrl)
                                      ? cProfile.avatarUrl
                                      : '';
                                return (
                                  <div key={comment.id} className="flex items-start gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => onOpenUserProfile(comment.ownerId)}
                                      className="shrink-0 cursor-pointer"
                                    >
                                      <RankedAvatar
                                        src={cAvatar}
                                        alt={comment.authorName}
                                        initial={comment.authorName.slice(0, 1).toLowerCase()}
                                        rank={rankByUid[comment.ownerId]}
                                        size="sm"
                                      />
                                    </button>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2">
                                        <button
                                          type="button"
                                          onClick={() => onOpenUserProfile(comment.ownerId)}
                                          className="text-xs text-[#E8DCE0] font-medium hover:text-[#D6A586] hover:underline underline-offset-4 cursor-pointer"
                                        >
                                          {comment.authorName}
                                          {isVerifiedProfile({
                                            isCreator: profilesByUid[comment.ownerId]?.isCreator,
                                            handle:
                                              profilesByUid[comment.ownerId]?.handle ||
                                              comment.authorHandle,
                                            followersCount:
                                              profilesByUid[comment.ownerId]?.followersCount,
                                          }) && (
                                            <VerifiedBadge
                                              kind={
                                                isCreatorProfile({
                                                  isCreator:
                                                    profilesByUid[comment.ownerId]?.isCreator,
                                                  handle:
                                                    profilesByUid[comment.ownerId]?.handle ||
                                                    comment.authorHandle,
                                                })
                                                  ? 'creator'
                                                  : 'verified'
                                              }
                                              size="xs"
                                              className="ml-1"
                                            />
                                          )}
                                          {rankByUid[comment.ownerId] && (
                                            <span
                                              className={`text-[10px] font-medium ml-1.5 ${LISTEN_RANK_META[rankByUid[comment.ownerId]].textClass}`}
                                            >
                                              {LISTEN_RANK_META[rankByUid[comment.ownerId]].shortLabel}
                                            </span>
                                          )}
                                          {comment.authorHandle && (
                                            <span className="text-[#C7B6D4] font-normal ml-1.5">
                                              @{comment.authorHandle}
                                            </span>
                                          )}
                                        </button>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="text-[11px] text-[#B4A4C9]">
                                            {formatRelativePostTime(comment.createdAt)}
                                          </span>
                                          {isSignedIn &&
                                            currentUid &&
                                            comment.ownerId !== currentUid &&
                                            onReportTarget && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onReportTarget({
                                                    targetType: 'reply',
                                                    targetId: comment.id,
                                                    parentId: item.id,
                                                    targetAuthorId: comment.ownerId,
                                                    targetAuthorLabel: comment.authorHandle
                                                      ? `@${comment.authorHandle}`
                                                      : comment.authorName,
                                                    contentSnapshot:
                                                      comment.body || 'feed reply',
                                                  })
                                                }
                                                aria-label="report reply"
                                                title="report reply"
                                                className="text-[#B4A4C9]/75 hover:text-[#D6A586] cursor-pointer"
                                              >
                                                <Flag className="w-3 h-3" />
                                              </button>
                                            )}
                                          {currentUid && comment.ownerId === currentUid && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void onDeleteComment(item.id, comment.id)
                                              }
                                              aria-label="delete reply"
                                              className="text-[#B4A4C9] hover:text-[#D6A586] cursor-pointer"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                      <p className="text-xs text-[#E8DCE0]/85 leading-relaxed mt-0.5 whitespace-pre-wrap">
                                        {comment.body}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            </div>

            {/* Desktop sidebar: Top Listeners leaderboard + Feed Rules */}
            <div className="hidden lg:block lg:col-span-4 space-y-5 lg:sticky lg:top-24">
              {totalListenersCount > 0 && (
                <section
                  aria-label="top listeners"
                  className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-6 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs text-[#B4A4C9]">listen leaderboard</p>
                      <button
                        type="button"
                        onClick={() => setLeaderboardOpen(true)}
                        className="text-xs text-[#D6A586] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                      >
                        view all ({totalListenersCount})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLeaderboardOpen(true)}
                      className="font-serif text-2xl text-[#E8DCE0] hover:text-[#D6A586] transition-colors leading-tight cursor-pointer text-left block"
                    >
                      top listeners
                    </button>
                    <p className="text-xs text-[#C7B6D4] leading-relaxed">
                      gold, silver, and bronze badges for the most subliminal listens.
                    </p>
                    <p className="text-xs text-[#b08328] leading-relaxed pt-0.5">
                      1st place wins a free express subliminal ($10 value) on the 1st of each month.
                    </p>
                    <p className="text-xs text-[#E8DCE0]/90 tabular-nums pt-0.5">
                      <span className="font-medium text-[#b08328]">{daysLeftLabel}</span> · prize
                      awarded {nextDateLabel}
                    </p>
                  </div>
                  {topThree.length === 0 ? (
                    <p className="text-xs text-[#C7B6D4] py-2">no ranked listeners yet.</p>
                  ) : (
                    <div className="divide-y divide-[#2A2E2B]">
                      {topThree.map((entry, idx) => {
                        const entryName = entry.profile.displayName || 'listener';
                        const entryAvatar =
                          entry.profile.avatarUrl && isValidJournalPhotoUrl(entry.profile.avatarUrl)
                            ? entry.profile.avatarUrl
                            : '';
                        const meta = LISTEN_RANK_META[entry.rank];
                        return (
                          <button
                            key={entry.uid}
                            type="button"
                            onClick={() => onOpenUserProfile(entry.uid)}
                            className="w-full py-3 first:pt-1 last:pb-1 flex items-center gap-3 text-left group cursor-pointer"
                          >
                            <RankedAvatar
                              src={entryAvatar}
                              alt={entryName}
                              initial={entryName.slice(0, 1).toLowerCase()}
                              rank={entry.rank}
                              size="card"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p
                                className={`text-[11px] font-medium ${
                                  idx === 0 ? 'text-[#b08328]' : meta.textClass
                                }`}
                              >
                                {meta.placeLabel}
                              </p>
                              <p className="text-sm font-medium text-[#E8DCE0] group-hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 max-w-full">
                                <span className="truncate">{entryName}</span>
                                {isVerifiedProfile(entry.profile) && (
                                  <VerifiedBadge
                                    kind={isCreatorProfile(entry.profile) ? 'creator' : 'verified'}
                                    size="xs"
                                  />
                                )}
                              </p>
                              {entry.profile.handle && (
                                <p className="text-xs text-[#C7B6D4] truncate">
                                  @{entry.profile.handle}
                                </p>
                              )}
                              <p className="text-xs text-[#B4A4C9] tabular-nums pt-0.5">
                                {entry.totalListens}{' '}
                                {entry.totalListens === 1 ? 'listen' : 'listens'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setLeaderboardOpen(true)}
                    className="w-full py-2 text-xs font-medium bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors rounded-xs cursor-pointer tabular-nums"
                  >
                    see all listeners ({totalListenersCount})
                  </button>
                  {monthlyWinners[0] && (
                    <div className="border-t border-[#2A2E2B] pt-3 space-y-0.5">
                      <p className="text-[11px] text-[#B4A4C9]">
                        latest monthly winner ({formatMonthKeyLabel(monthlyWinners[0].monthKey)})
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenUserProfile(monthlyWinners[0].winnerUid)}
                        className="text-xs font-medium text-[#F3CF7A] hover:underline underline-offset-4 cursor-pointer"
                      >
                        @{monthlyWinners[0].winnerHandle || monthlyWinners[0].winnerDisplayName} —
                        free express prize
                      </button>
                    </div>
                  )}
                </section>
              )}

              <aside
                aria-label="feed rules"
                className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-6 space-y-5"
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#B4A4C9]">community guidelines</p>
                  <h2 className="font-serif text-2xl text-[#E8DCE0] leading-tight">feed rules</h2>
                  <p className="text-xs text-[#C7B6D4] leading-relaxed">
                    keep this space calm, genuine, and respectful for every listener.
                  </p>
                </div>
                <FeedRulesContent />
              </aside>
            </div>
          </div>
            );
          })()
        ) : !isSignedIn ? (
          <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 max-w-xl mx-auto text-center space-y-4">
            <p className="font-serif italic text-3xl text-[#E8DCE0]">private progress log</p>
            <p className="text-sm text-[#C7B6D4]">
              sign in with google to save private dated progress entries and reflections.
            </p>
            <button
              type="button"
              onClick={onRequireSignIn}
              className="px-6 py-2.5 text-sm font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
            >
              sign in with google
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <form
              onSubmit={handleAddLog}
              className="lg:col-span-5 bg-[#1D1C1A] border border-[#6F4B3B]/55 rounded-sm p-6 space-y-4 lg:sticky lg:top-24"
            >
              <h2 className="font-serif text-2xl text-[#E8DCE0]">log a milestone</h2>
              <label className="block space-y-1">
                <span className="text-xs text-[#C7B6D4]">milestone title</span>
                <input
                  type="text"
                  value={logTitle}
                  onChange={(event) => setLogTitle(event.target.value)}
                  maxLength={FIELD_LIMITS.glowUpTitle}
                  placeholder="e.g. week two reflection"
                  required
                  className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-[#C7B6D4]">category</span>
                  <select
                    value={logCat}
                    onChange={(event) => setLogCat(event.target.value as SubliminalCategory)}
                    className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
                  >
                    {SUBLIMINAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#C7B6D4]">date</span>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(event) => setLogDate(event.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs text-[#C7B6D4]">feeling (optional)</span>
                <input
                  type="text"
                  value={logFeeling}
                  onChange={(event) => setLogFeeling(event.target.value)}
                  maxLength={FIELD_LIMITS.glowUpFeeling}
                  placeholder="e.g. confident, serene"
                  className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#C7B6D4]">notes</span>
                <textarea
                  value={logNote}
                  onChange={(event) => setLogNote(event.target.value)}
                  maxLength={FIELD_LIMITS.glowUpNote}
                  rows={4}
                  required
                  placeholder="note compliments, mood shifts, mirror moments, or consistency wins..."
                  className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none resize-y"
                />
              </label>
              <button
                type="submit"
                disabled={savingLog}
                className="w-full px-5 py-2.5 text-sm font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs disabled:opacity-40 cursor-pointer"
              >
                save milestone
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {glowUpLogs.length === 0 ? (
                <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 text-center space-y-1.5">
                  <p className="font-serif italic text-2xl text-[#E8DCE0]">no milestones logged yet</p>
                  <p className="text-xs text-[#C7B6D4]">
                    your personal progress log is strictly private to your account.
                  </p>
                </div>
              ) : (
                glowUpLogs.map((log) => (
                  <article
                    key={log.id}
                    className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-6 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[#D6A586]">{log.category}</span>
                          <span aria-hidden="true" className="text-[#6F4B3B]">
                            ·
                          </span>
                          <span className="tabular-nums text-[#C7B6D4]">
                            {formatReadableDate(log.entryDate)}
                          </span>
                          {log.feeling && (
                            <>
                              <span aria-hidden="true" className="text-[#6F4B3B]">
                                ·
                              </span>
                              <span className="text-[#B4A4C9]">{log.feeling}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-serif text-2xl text-[#E8DCE0] mt-1">{log.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteGlowUpLog(log.id)}
                        aria-label={`delete ${log.title}`}
                        className="p-1.5 text-[#B4A4C9] hover:text-[#D6A586] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-[#E8DCE0]/88 leading-relaxed whitespace-pre-wrap">
                      {log.milestoneNote}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        )}

        {/* Bottom feed navigation & post action bar */}
        <div className="sticky bottom-5 z-30 pt-4 flex justify-center pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-center gap-2.5 px-3.5 py-2 bg-[#1D1C1A]/95 backdrop-blur-md border border-[#6F4B3B]/75 rounded-sm shadow-[0_14px_36px_rgba(0,0,0,0.65)]">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              aria-label="create post"
              title="new post"
              className="w-11 h-11 rounded-full bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586]"
            >
              <Plus className="w-4 h-4" />
            </button>

            <span aria-hidden="true" className="w-px h-6 bg-[#6F4B3B]/45 mx-1" />

            <button
              type="button"
              onClick={() => {
                if (isSignedIn && currentUid) {
                  onOpenUserProfile(currentUid);
                } else {
                  onRequireSignIn();
                }
              }}
              aria-label="my profile"
              title="my profile"
              className="w-11 h-11 rounded-sm border border-[#6F4B3B]/60 bg-[#161210] text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586]"
            >
              <UserIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('feed')}
              aria-label="feed posts"
              aria-pressed={tab === 'feed'}
              title="feed posts"
              className={`w-11 h-11 rounded-sm border transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586] ${
                tab === 'feed'
                  ? 'bg-[#E8DCE0] border-[#E8DCE0] text-[#161210]'
                  : 'bg-[#161210] border-[#6F4B3B]/60 text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586]'
              }`}
            >
              <LayoutList className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('personal')}
              aria-label="my progress log"
              aria-pressed={tab === 'personal'}
              title="my progress log"
              className={`w-11 h-11 rounded-sm border transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586] ${
                tab === 'personal'
                  ? 'bg-[#E8DCE0] border-[#E8DCE0] text-[#161210]'
                  : 'bg-[#161210] border-[#6F4B3B]/60 text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586]'
              }`}
            >
              <NotebookPen className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <FeedPostModal
        open={composerOpen || Boolean(editingPost)}
        onClose={() => {
          setComposerOpen(false);
          setEditingPost(null);
        }}
        editingPost={editingPost}
        isSignedIn={isSignedIn}
        currentProfile={currentProfile}
        moderationStatus={moderationStatus}
        subliminals={subliminals}
        onRequireSignIn={onRequireSignIn}
        onShareResult={onShareResult}
        onUpdateResult={onUpdateResult}
        onPostSuccess={() => {
          if (!editingPost) onChangeTab('feed');
        }}
      />

      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        profilesByUid={profilesByUid}
        monthlyWinners={monthlyWinners}
        currentUid={currentUid}
        onOpenUserProfile={onOpenUserProfile}
      />

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/88 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={() => setLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
          aria-label="feed photo preview"
        >
          <div
            className="relative max-w-3xl w-full bg-[#1D1C1A] p-3 border border-[#6F4B3B]/65 rounded-sm shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="close photo preview"
              className="absolute top-5 right-5 z-10 p-2 bg-[#161210]/90 border border-[#6F4B3B]/70 text-[#E8DCE0] hover:bg-[#E8DCE0] hover:text-[#161210] transition-colors rounded-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxSrc}
              alt="feed attachment"
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain bg-[#161210] contrast-[0.96] saturate-[0.93]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
