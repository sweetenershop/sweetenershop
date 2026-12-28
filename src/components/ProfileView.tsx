import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid3X3,
  Headphones,
  ImagePlus,
  LayoutList,
  ListMusic,
  Loader2,
  MessageCircle,
  NotebookPen,
  Pencil,
  Plus,
  Shield,
  ThumbsUp,
  Trash2,
  UserCheck,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  computeListenLeaderboard,
  computeStreak,
  CREATOR_HANDLE,
  FIELD_LIMITS,
  formatHandle,
  formatJoinedMonthYear,
  formatListenMilestoneShort,
  formatMonthKeyLabel,
  getEarnedDayMilestones,
  getEarnedListenMilestones,
  getListeningDaysCount,
  getNextDayMilestone,
  getNextListenMilestone,
  getPostHashtags,
  getTotalListens,
  isCreatorProfile,
  isValidJournalPhotoUrl,
  isVerifiedProfile,
  LISTEN_RANK_META,
  type AppView,
  type CommunityResult,
  type Conversation,
  type FeedCategory,
  type ModeratedUser,
  type MonthlyWinner,
  type Playlist,
  type PublicProfile,
  type RoutineLog,
  type Subliminal,
  type VisionItem,
} from '../types';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import { CommunitySearchBar } from './CommunitySearchBar';
import { FeedPostModal } from './FeedPostModal';
import { HashtagStory } from './HashtagText';
import { MessagesModal } from './MessagesModal';
import { RankedAvatar } from './RankedAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import type { ReportTarget } from './ReportModal';

interface ProfileViewProps {
  isSignedIn: boolean;
  isAdmin?: boolean;
  currentUid: string | null;
  currentProfile: PublicProfile | null;
  moderationStatus?: ModeratedUser | null;
  viewedUid: string | null;
  viewedProfile: PublicProfile | null;
  profilesByUid: Record<string, PublicProfile>;
  fallbackDisplayName: string;
  currentUserCreationTime?: string | null;
  subliminals: Subliminal[];
  communityResults: CommunityResult[];
  visionItems: VisionItem[];
  playlists: Playlist[];
  routineLogs: RoutineLog[];
  listenCounts: Record<string, number>;
  unredeemedPrize?: MonthlyWinner | null;
  likedResultIds: Set<string>;
  followingIds: Set<string>;
  conversations: Conversation[];
  onRequireSignIn: () => void;
  onNavigate: (view: AppView) => void;
  onOpenOwnProfile: () => void;
  onOpenUserProfile: (targetUid: string) => void;
  onOpenFeedTab: (tab: 'feed' | 'personal') => void;
  onToggleFollow: (targetUid: string) => Promise<void>;
  onSendDirectMessage: (recipientUid: string, body: string) => Promise<boolean>;
  onReportTarget?: (target: ReportTarget) => void;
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
  onSavePublicProfile: (payload: {
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    websiteUrl: string;
  }) => Promise<void>;
  onOpenAccountData: () => void;
  onReactivateAccount: () => Promise<void>;
  onToggleLikeResult: (result: CommunityResult) => Promise<void>;
  onDeleteResult: (resultId: string) => Promise<void>;
  onDeleteVision?: (itemId: string) => Promise<void>;
  onOpenHashtag: (tag: string) => void;
  onOpenTopic: (topicQuery: string) => void;
}

type ProfileTab = 'posts' | 'vision' | 'playlists';

export function ProfileView({
  isSignedIn,
  isAdmin = false,
  currentUid,
  currentProfile,
  moderationStatus = null,
  viewedUid,
  viewedProfile,
  profilesByUid,
  fallbackDisplayName,
  currentUserCreationTime = null,
  subliminals,
  communityResults,
  visionItems,
  playlists,
  routineLogs,
  listenCounts,
  unredeemedPrize = null,
  likedResultIds,
  followingIds,
  conversations,
  onRequireSignIn,
  onNavigate,
  onOpenOwnProfile,
  onOpenUserProfile,
  onOpenFeedTab,
  onToggleFollow,
  onSendDirectMessage,
  onReportTarget,
  onShareResult,
  onUpdateResult,
  onSavePublicProfile,
  onOpenAccountData,
  onReactivateAccount,
  onToggleLikeResult,
  onDeleteResult,
  onDeleteVision,
  onOpenHashtag,
  onOpenTopic,
}: ProfileViewProps) {
  const targetUid = viewedUid || currentUid;
  const isOwnProfile = Boolean(currentUid && targetUid && currentUid === targetUid);

  const [tab, setTab] = useState<ProfileTab>('posts');
  const [visionGroupFilter, setVisionGroupFilter] = useState<string>('all');
  const [selectedPost, setSelectedPost] = useState<CommunityResult | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CommunityResult | null>(null);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [messagesPeerUid, setMessagesPeerUid] = useState<string | null>(null);
  const [followLoading, setFollowLoading] = useState(false);
  const [followerUids, setFollowerUids] = useState<string[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [followListModal, setFollowListModal] = useState<'followers' | 'following' | null>(null);
  const [resultsStoryIndex, setResultsStoryIndex] = useState<number | null>(null);
  const [activeMilestoneStory, setActiveMilestoneStory] = useState<{
    kind: 'listens' | 'days';
    target: number;
    unlocked: boolean;
  } | null>(null);

  // Edit profile form (zero external links)
  const [handleInput, setHandleInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [bioInput, setBioInput] = useState('');
  const [avatarInput, setAvatarInput] = useState('');
  const [editError, setEditError] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab('posts');
    setVisionGroupFilter('all');
    setFollowListModal(null);
  }, [targetUid]);

  useEffect(() => {
    if (!targetUid) {
      setFollowerUids([]);
      setFollowingUids([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [followersSnap, followingSnap] = await Promise.all([
          getDocs(query(collection(db, 'publicProfiles', targetUid, 'followers'), limit(100))),
          getDocs(query(collection(db, 'publicProfiles', targetUid, 'following'), limit(100))),
        ]);
        if (!cancelled) {
          setFollowerUids(followersSnap.docs.map((d) => d.id));
          setFollowingUids(followingSnap.docs.map((d) => d.id));
        }
      } catch {
        if (!cancelled) {
          setFollowerUids([]);
          setFollowingUids([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [targetUid, followingIds]);

  const userPosts = useMemo(
    () => (targetUid ? communityResults.filter((item) => item.ownerId === targetUid) : []),
    [communityResults, targetUid],
  );

  const activeSelectedPost = useMemo(
    () =>
      selectedPost
        ? communityResults.find((item) => item.id === selectedPost.id) || selectedPost
        : null,
    [communityResults, selectedPost],
  );

  const listenLeaderboard = useMemo(
    () => computeListenLeaderboard(profilesByUid),
    [profilesByUid],
  );
  const viewedRank = targetUid ? listenLeaderboard.rankByUid[targetUid] : undefined;
  const localTotalListens = useMemo(() => getTotalListens(listenCounts), [listenCounts]);
  const resolvedTotalListens = isOwnProfile
    ? Math.max(localTotalListens, viewedProfile?.totalListens ?? 0)
    : Math.max(0, Math.floor(viewedProfile?.totalListens ?? 0));

  const isFollowingViewed = Boolean(targetUid && followingIds.has(targetUid));
  const resolvedFollowersCount =
    typeof viewedProfile?.followersCount === 'number'
      ? Math.max(viewedProfile.followersCount, followerUids.length)
      : followerUids.length;
  const resolvedFollowingCount = isOwnProfile ? followingIds.size : followingUids.length;

  const streakDays = useMemo(() => computeStreak(routineLogs), [routineLogs]);
  const localListeningDays = useMemo(() => getListeningDaysCount(routineLogs), [routineLogs]);
  const resolvedListeningDays = isOwnProfile
    ? Math.max(localListeningDays, viewedProfile?.listeningDaysCount ?? 0)
    : Math.max(0, Math.floor(viewedProfile?.listeningDaysCount ?? 0));

  const earnedListenMilestones = useMemo(
    () => getEarnedListenMilestones(resolvedTotalListens),
    [resolvedTotalListens],
  );
  const nextListenMilestone = useMemo(
    () => getNextListenMilestone(resolvedTotalListens),
    [resolvedTotalListens],
  );
  const earnedDayMilestones = useMemo(
    () => getEarnedDayMilestones(resolvedListeningDays),
    [resolvedListeningDays],
  );
  const nextDayMilestone = useMemo(
    () => getNextDayMilestone(resolvedListeningDays),
    [resolvedListeningDays],
  );

  useEffect(() => {
    setResultsStoryIndex(null);
    setActiveMilestoneStory(null);
  }, [targetUid]);

  useEffect(() => {
    if (resultsStoryIndex === null) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setResultsStoryIndex(null);
      } else if (event.key === 'ArrowRight' && userPosts.length > 0) {
        setResultsStoryIndex((prev) =>
          prev === null ? null : (prev + 1) % userPosts.length,
        );
      } else if (event.key === 'ArrowLeft' && userPosts.length > 0) {
        setResultsStoryIndex((prev) =>
          prev === null ? null : (prev - 1 + userPosts.length) % userPosts.length,
        );
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [resultsStoryIndex, userPosts.length]);

  const actionButtonsBar = (
    <div className="flex items-center justify-center gap-2.5">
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
        onClick={onOpenOwnProfile}
        aria-label="my profile"
        aria-pressed={isOwnProfile}
        title="my profile"
        className={`w-11 h-11 rounded-sm border transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586] ${
          isOwnProfile
            ? 'bg-[#E8DCE0] border-[#E8DCE0] text-[#161210]'
            : 'bg-[#1D1C1A] border-[#6F4B3B]/60 text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586]'
        }`}
      >
        <UserIcon className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onOpenFeedTab('feed')}
        aria-label="feed posts"
        title="feed posts"
        className="w-11 h-11 rounded-sm border border-[#6F4B3B]/60 bg-[#1D1C1A] text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586]"
      >
        <LayoutList className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onOpenFeedTab('personal')}
        aria-label="my progress log"
        title="my progress log"
        className="w-11 h-11 rounded-sm border border-[#6F4B3B]/60 bg-[#1D1C1A] text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A586]"
      >
        <NotebookPen className="w-4 h-4" />
      </button>
    </div>
  );

  if (!targetUid) {
    return (
      <div className="min-h-full bg-[#161210] text-[#E8DCE0] pb-24 relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_at_top_left,rgba(180,164,201,0.14),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(214,165,134,0.12),transparent_52%)]"
        />
        <div className="relative max-w-4xl mx-auto px-6 pt-12 space-y-8">
          <div className="flex flex-col items-center gap-4 pb-6 border-b border-[#6F4B3B]/45">
            {actionButtonsBar}
            <CommunitySearchBar
              profilesByUid={profilesByUid}
              communityResults={communityResults}
              subliminals={subliminals}
              onSelectUser={onOpenUserProfile}
              onSelectHashtag={onOpenHashtag}
              onSelectTopic={onOpenTopic}
            />
          </div>
          <div className="bg-[#1D1C1A] border border-[#6F4B3B]/55 rounded-sm p-12 text-center space-y-5 shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
            <p className="text-xs text-[#C7B6D4]">personal profile</p>
            <h1 className="font-serif text-4xl text-[#E8DCE0]">
              sign in to open your sweetener profile.
            </h1>
            <p className="text-sm text-[#B4A4C9] max-w-md mx-auto leading-relaxed">
              customize your @handle, avatar, and bio, and view your feed posts, vision board grid,
              and listening highlights in one place.
            </p>
            <button
              type="button"
              onClick={onRequireSignIn}
              className="px-6 py-3 text-sm font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
            >
              sign in with google
            </button>
          </div>
        </div>

        <FeedPostModal
          open={composerOpen}
          onClose={() => setComposerOpen(false)}
          isSignedIn={isSignedIn}
          currentProfile={currentProfile}
          subliminals={subliminals}
          onRequireSignIn={onRequireSignIn}
          onShareResult={onShareResult}
        />
      </div>
    );
  }

  const resolvedDisplayName =
    viewedProfile?.displayName ||
    userPosts[0]?.alias ||
    (isOwnProfile ? fallbackDisplayName : '') ||
    'sweetener listener';
  const resolvedHandle =
    viewedProfile?.handle ||
    userPosts[0]?.authorHandle ||
    formatHandle(resolvedDisplayName, targetUid);
  const resolvedBio = viewedProfile?.bio || '';
  const resolvedAvatar =
    viewedProfile?.avatarUrl && isValidJournalPhotoUrl(viewedProfile.avatarUrl)
      ? viewedProfile.avatarUrl
      : userPosts[0]?.authorAvatarUrl && isValidJournalPhotoUrl(userPosts[0].authorAvatarUrl)
        ? userPosts[0].authorAvatarUrl
        : '';
  const joinedMonthYear = formatJoinedMonthYear(
    viewedProfile?.createdAt,
    isOwnProfile ? currentUserCreationTime : null,
  );

  function openEditModal() {
    setHandleInput(resolvedHandle);
    setNameInput(resolvedDisplayName);
    setBioInput(resolvedBio);
    setAvatarInput(resolvedAvatar);
    setEditError('');
    setEditOpen(true);
  }

  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setEditError('');
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 120000, 480);
      if (!isValidJournalPhotoUrl(dataUrl)) {
        throw new Error('unsupported image format.');
      }
      setAvatarInput(dataUrl);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'could not process avatar image.');
    } finally {
      setUploadingAvatar(false);
      event.target.value = '';
    }
  }

  async function handleSubmitProfile(event: React.FormEvent) {
    event.preventDefault();
    setEditError('');
    const cleanHandle = handleInput.toLowerCase().trim();
    if (!/^[a-z0-9._]{2,30}$/.test(cleanHandle)) {
      setEditError('username must be 2–30 lowercase letters, numbers, dots, or underscores.');
      return;
    }
    if (
      cleanHandle === CREATOR_HANDLE &&
      !isAdmin &&
      currentProfile?.handle?.toLowerCase() !== CREATOR_HANDLE
    ) {
      setEditError(`@${CREATOR_HANDLE} is reserved for the creator account.`);
      return;
    }
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setEditError('display name cannot be empty.');
      return;
    }
    const cleanAvatar = avatarInput.trim();
    if (cleanAvatar && !isValidJournalPhotoUrl(cleanAvatar)) {
      setEditError('please upload a supported jpeg, png, or webp image.');
      return;
    }

    setSavingProfile(true);
    try {
      await onSavePublicProfile({
        handle: cleanHandle,
        displayName: cleanName.slice(0, 60),
        bio: bioInput.trim().slice(0, FIELD_LIMITS.bio),
        avatarUrl: cleanAvatar,
        websiteUrl: '',
      });
      setEditOpen(false);
    } finally {
      setSavingProfile(false);
    }
  }

  if (!isOwnProfile && viewedProfile?.deactivated) {
    return (
      <div className="min-h-full bg-[#161210] text-[#E8DCE0] pb-24 relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_at_top_left,rgba(180,164,201,0.14),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(214,165,134,0.12),transparent_52%)]"
        />
        <div className="relative max-w-4xl mx-auto px-6 pt-12 space-y-8">
          <div className="flex flex-col items-center gap-4 pb-6 border-b border-[#6F4B3B]/45">
            {actionButtonsBar}
          </div>
          <div className="bg-[#1D1C1A] border border-[#6F4B3B]/55 rounded-sm p-12 text-center space-y-4">
            <h1 className="font-serif text-3xl text-[#E8DCE0]">
              this account is temporarily deactivated.
            </h1>
            <p className="text-sm text-[#B4A4C9] max-w-md mx-auto leading-relaxed">
              this listener has paused their public profile and posts for now.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="px-5 py-2.5 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
            >
              back to feed
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#161210] text-[#E8DCE0] pb-24 relative overflow-x-clip">
      {/* Soft dreamy glamour flash ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top_left,rgba(180,164,201,0.14),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(214,165,134,0.12),transparent_52%)]"
      />

      <div className="relative max-w-4xl mx-auto px-6 pt-10 space-y-8">
        <div className="flex flex-col items-center gap-4 pb-6 border-b border-[#6F4B3B]/45">
          {!isOwnProfile && (
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="self-start inline-flex items-center gap-1.5 text-xs text-[#C7B6D4] hover:text-[#D6A586] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>back to feed</span>
            </button>
          )}
          {actionButtonsBar}
          <CommunitySearchBar
            profilesByUid={profilesByUid}
            communityResults={communityResults}
            subliminals={subliminals}
            onSelectUser={onOpenUserProfile}
            onSelectHashtag={onOpenHashtag}
            onSelectTopic={onOpenTopic}
          />
        </div>

        {isOwnProfile && currentProfile?.deactivated && (
          <div className="bg-[#1D1C1A] border border-[#D6A586]/65 rounded-sm px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#D6A586]">
                your account is currently paused (temporarily removed)
              </p>
              <p className="text-xs text-[#C7B6D4]">
                your public profile and feed posts are hidden from others. your private sanctuary data is still intact.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onReactivateAccount()}
              className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              reactivate account
            </button>
          </div>
        )}

        {isOwnProfile && unredeemedPrize && (
          <div className="bg-[#1D1C1A] border border-[#F3CF7A]/70 rounded-sm px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#F3CF7A]">
                1st place monthly listener winner ({formatMonthKeyLabel(unredeemedPrize.monthKey)})
              </p>
              <p className="text-xs text-[#E8DCE0]/90">
                you earned a free express custom subliminal ($10 value). redeem it anytime in the
                shop.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-4 py-2 text-xs font-medium bg-[#F3CF7A] text-[#161210] hover:bg-[#FFF1B8] rounded-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              claim free express
            </button>
          </div>
        )}

        {/* Instagram-style 2-column profile header in soft-edge film tones */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center gap-7 sm:gap-12 pb-8 border-b border-[#6F4B3B]/45">
          <div className="shrink-0">
            <RankedAvatar
              src={resolvedAvatar}
              alt={resolvedDisplayName}
              initial={resolvedDisplayName.slice(0, 1).toLowerCase()}
              rank={viewedRank}
              size="lg"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-4 w-full">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-xl font-medium text-[#E8DCE0] tracking-[-0.01em] truncate">
                  @{resolvedHandle}
                </h1>
                {isVerifiedProfile({
                  isCreator: viewedProfile?.isCreator,
                  handle: resolvedHandle,
                  followersCount: resolvedFollowersCount,
                }) && (
                  <VerifiedBadge
                    kind={
                      isCreatorProfile({
                        isCreator: viewedProfile?.isCreator,
                        handle: resolvedHandle,
                      })
                        ? 'creator'
                        : 'verified'
                    }
                    size="md"
                  />
                )}
              </div>
              {isOwnProfile ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>edit profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMessagesPeerUid(null);
                      setMessagesOpen(true);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <MessageCircle className="w-3 h-3 text-[#D6A586]" />
                    <span>
                      {conversations.length > 0 ? `messages (${conversations.length})` : 'messages'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAccountData}
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#C7B6D4] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Shield className="w-3 h-3 text-[#D6A586]" />
                    <span>account &amp; data</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={followLoading}
                    onClick={async () => {
                      if (!isSignedIn) {
                        onRequireSignIn();
                        return;
                      }
                      setFollowLoading(true);
                      try {
                        await onToggleFollow(targetUid);
                      } finally {
                        setFollowLoading(false);
                      }
                    }}
                    className={`px-4 py-1.5 text-xs font-medium transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      isFollowingViewed
                        ? 'bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#E8DCE0] hover:border-[#D6A586]'
                        : 'bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586]'
                    }`}
                  >
                    {isFollowingViewed ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-[#D6A586]" />
                        <span>following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>follow</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSignedIn) {
                        onRequireSignIn();
                        return;
                      }
                      setMessagesPeerUid(targetUid);
                      setMessagesOpen(true);
                    }}
                    className="px-4 py-1.5 text-xs font-medium bg-[#2A2E2B] border border-[#6F4B3B]/65 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#D6A586]" />
                    <span>message</span>
                  </button>
                </div>
              )}
            </div>

            {/* Instagram-style 3-stat row (posts, followers, following) */}
            <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-sm tabular-nums">
              <div>
                <span className="font-medium text-[#E8DCE0]">{userPosts.length}</span>{' '}
                <span className="text-[#C7B6D4]">{userPosts.length === 1 ? 'post' : 'posts'}</span>
              </div>
              <button
                type="button"
                onClick={() => setFollowListModal('followers')}
                className="hover:opacity-80 transition-opacity cursor-pointer"
              >
                <span className="font-medium text-[#E8DCE0]">{resolvedFollowersCount}</span>{' '}
                <span className="text-[#C7B6D4]">
                  {resolvedFollowersCount === 1 ? 'follower' : 'followers'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setFollowListModal('following')}
                className="hover:opacity-80 transition-opacity cursor-pointer"
              >
                <span className="font-medium text-[#E8DCE0]">{resolvedFollowingCount}</span>{' '}
                <span className="text-[#C7B6D4]">following</span>
              </button>
              <div>
                <span className="font-medium text-[#E8DCE0]">{resolvedTotalListens}</span>{' '}
                <span className="text-[#C7B6D4]">
                  {resolvedTotalListens === 1 ? 'listen' : 'listens'}
                </span>
              </div>
            </div>

            {/* Name, rank label, joined date & bio (no links) */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <p className="font-serif text-lg text-[#D6A586]">{resolvedDisplayName}</p>
                {isCreatorProfile({
                  isCreator: viewedProfile?.isCreator,
                  handle: resolvedHandle,
                }) && (
                  <span className="text-[11px] font-medium tracking-[0.02em] text-[var(--pl-verified-bg)]">
                    creator profile
                  </span>
                )}
                {viewedRank && (
                  <span
                    className={`text-[11px] leading-[16.5px] w-[134.833px] h-[11.5px] font-medium tracking-[0.02em] ${LISTEN_RANK_META[viewedRank].textClass}`}
                  >
                    {LISTEN_RANK_META[viewedRank].placeLabel}
                  </span>
                )}
              </div>
              {resolvedBio ? (
                <p className="text-sm text-[#E8DCE0]/90 leading-relaxed max-w-lg whitespace-pre-wrap">
                  {resolvedBio}
                </p>
              ) : isOwnProfile ? (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="text-xs text-[#C7B6D4] underline underline-offset-4 hover:text-[#D6A586] cursor-pointer"
                >
                  add a bio about your mindset & routine
                </button>
              ) : null}
              {joinedMonthYear && (
                <p className="text-xs text-[#B4A4C9] pt-0.5 tabular-nums">
                  joined {joinedMonthYear}
                </p>
              )}
            </div>
          </div>
        </header>

        {/* Instagram-style Milestones & Results Story Highlights */}
        <section
          aria-label="milestones and results highlights"
          className="flex items-start gap-5 overflow-x-auto pb-2"
        >
          {/* 1. Posted Results Story Highlight */}
          <button
            type="button"
            onClick={() => setResultsStoryIndex(0)}
            className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer"
          >
            <div
              className={`w-16 h-16 rounded-full border bg-[#1D1C1A] p-1 flex items-center justify-center transition-colors ${
                userPosts.length > 0
                  ? 'border-[#D6A586] group-hover:border-[#E8DCE0]'
                  : 'border-[#6F4B3B]/60 group-hover:border-[#D6A586]'
              }`}
            >
              <div className="w-full h-full rounded-full bg-[#2A2E2B] flex items-center justify-center font-serif italic text-base text-[#E8DCE0] group-hover:text-[#D6A586] tabular-nums">
                {userPosts.length}
              </div>
            </div>
            <span className="text-[11px] text-[#C7B6D4] group-hover:text-[#E8DCE0] max-w-[78px] truncate">
              results
            </span>
          </button>

          {/* 2. Earned Listen Milestones (500, 1000, 1500, 2000...) */}
          {earnedListenMilestones.map((milestone) => (
            <button
              key={`listen-ms-${milestone}`}
              type="button"
              onClick={() =>
                setActiveMilestoneStory({
                  kind: 'listens',
                  target: milestone,
                  unlocked: true,
                })
              }
              className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full border border-[#F3CF7A]/80 group-hover:border-[#F3CF7A] bg-[#1D1C1A] p-1 flex items-center justify-center transition-colors">
                <div className="w-full h-full rounded-full bg-[#2A2E2B] flex items-center justify-center font-serif italic text-base text-[#F3CF7A] tabular-nums">
                  {formatListenMilestoneShort(milestone)}
                </div>
              </div>
              <span className="text-[11px] text-[#C7B6D4] group-hover:text-[#E8DCE0] max-w-[84px] truncate tabular-nums">
                {milestone.toLocaleString()} listens
              </span>
            </button>
          ))}

          {/* 3. Earned Days Listened Milestones (15, 30, 60, 90...) */}
          {earnedDayMilestones.map((daysMilestone) => (
            <button
              key={`days-ms-${daysMilestone}`}
              type="button"
              onClick={() =>
                setActiveMilestoneStory({
                  kind: 'days',
                  target: daysMilestone,
                  unlocked: true,
                })
              }
              className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full border border-[#C7B6D4]/80 group-hover:border-[#D6A586] bg-[#1D1C1A] p-1 flex items-center justify-center transition-colors">
                <div className="w-full h-full rounded-full bg-[#2A2E2B] flex items-center justify-center font-serif italic text-base text-[#D6A586] tabular-nums">
                  {daysMilestone}d
                </div>
              </div>
              <span className="text-[11px] text-[#C7B6D4] group-hover:text-[#E8DCE0] max-w-[78px] truncate tabular-nums">
                {daysMilestone} days
              </span>
            </button>
          ))}

          {/* Next Upcoming Milestones Preview (own profile) */}
          {isOwnProfile && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveMilestoneStory({
                    kind: 'listens',
                    target: nextListenMilestone,
                    unlocked: false,
                  })
                }
                className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer opacity-80 hover:opacity-100 transition-opacity"
              >
                <div className="w-16 h-16 rounded-full border border-dashed border-[#6F4B3B]/75 group-hover:border-[#F3CF7A]/80 bg-[#1D1C1A] p-1 flex items-center justify-center transition-colors">
                  <div className="w-full h-full rounded-full bg-[#2A2E2B]/65 flex items-center justify-center font-serif italic text-sm text-[#B4A4C9] group-hover:text-[#F3CF7A] tabular-nums">
                    {formatListenMilestoneShort(nextListenMilestone)}
                  </div>
                </div>
                <span className="text-[11px] text-[#B4A4C9] group-hover:text-[#E8DCE0] max-w-[84px] truncate tabular-nums">
                  next · {nextListenMilestone.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveMilestoneStory({
                    kind: 'days',
                    target: nextDayMilestone,
                    unlocked: false,
                  })
                }
                className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer opacity-80 hover:opacity-100 transition-opacity"
              >
                <div className="w-16 h-16 rounded-full border border-dashed border-[#6F4B3B]/75 group-hover:border-[#D6A586]/80 bg-[#1D1C1A] p-1 flex items-center justify-center transition-colors">
                  <div className="w-full h-full rounded-full bg-[#2A2E2B]/65 flex items-center justify-center font-serif italic text-sm text-[#B4A4C9] group-hover:text-[#D6A586] tabular-nums">
                    {nextDayMilestone}d
                  </div>
                </div>
                <span className="text-[11px] text-[#B4A4C9] group-hover:text-[#E8DCE0] max-w-[78px] truncate tabular-nums">
                  next · {nextDayMilestone}d
                </span>
              </button>
            </>
          )}
        </section>

        {/* Instagram-style top-line tab switcher */}
        <div className="border-t border-[#6F4B3B]/45">
          <div className="flex items-center justify-center gap-8 sm:gap-12">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`pt-3.5 pb-2 text-xs inline-flex items-center gap-1.5 border-t transition-colors -mt-px cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'posts'
                  ? 'border-[#D6A586] text-[#E8DCE0] font-medium'
                  : 'border-transparent text-[#B4A4C9] hover:text-[#E8DCE0]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>posts</span>
            </button>

            {isOwnProfile && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('vision')}
                  className={`pt-3.5 pb-2 text-xs inline-flex items-center gap-1.5 border-t transition-colors -mt-px cursor-pointer whitespace-nowrap shrink-0 ${
                    tab === 'vision'
                      ? 'border-[#D6A586] text-[#E8DCE0] font-medium'
                      : 'border-transparent text-[#B4A4C9] hover:text-[#E8DCE0]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>vision board</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('playlists')}
                  className={`pt-3.5 pb-2 text-xs inline-flex items-center gap-1.5 border-t transition-colors -mt-px cursor-pointer whitespace-nowrap shrink-0 ${
                    tab === 'playlists'
                      ? 'border-[#D6A586] text-[#E8DCE0] font-medium'
                      : 'border-transparent text-[#B4A4C9] hover:text-[#E8DCE0]'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span>playlists</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Instagram-style 3-column square grid content */}
        {tab === 'posts' && (
          userPosts.length === 0 ? (
            <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 text-center space-y-3">
              <p className="font-serif italic text-2xl text-[#E8DCE0]">no posts yet</p>
              <p className="text-xs text-[#C7B6D4]">
                {isOwnProfile
                  ? 'share a post in the feed to see it in your grid.'
                  : 'this listener has not posted in the feed yet.'}
              </p>
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => onNavigate('results')}
                  className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                >
                  post to feed
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
              {userPosts.map((post) => {
                const hasPhoto = Boolean(post.imageUrl && isValidJournalPhotoUrl(post.imageUrl));
                const metaLine = [post.category, post.timeframe].filter(Boolean).join(' · ');
                const postTags = getPostHashtags(post);
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="relative aspect-square bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-xs overflow-hidden text-left group cursor-pointer"
                  >
                    {hasPhoto && post.imageUrl ? (
                      <div className="film-photo-frame w-full h-full">
                        <img
                          src={post.imageUrl}
                          alt={post.subliminalTitle || 'feed post'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover contrast-[0.96] saturate-[0.93] group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full p-3 sm:p-5 bg-gradient-to-b from-[#1D1C1A] to-[#2A2E2B] flex flex-col justify-between">
                        <span className="text-[10px] sm:text-[11px] text-[#D6A586] truncate">
                          {metaLine}
                        </span>
                        <p className="font-serif text-sm sm:text-lg text-[#E8DCE0] line-clamp-3 leading-snug">
                          {post.subliminalTitle || post.story}
                        </p>
                        {postTags.length > 0 ? (
                          <p className="text-[10px] sm:text-[11px] text-[#C7B6D4] truncate hidden sm:block">
                            {postTags.slice(0, 3).map((t) => `#${t}`).join(' ')}
                          </p>
                        ) : post.subliminalTitle ? (
                          <p className="text-[11px] text-[#C7B6D4] line-clamp-2 hidden sm:block">
                            {post.story}
                          </p>
                        ) : null}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-[#161210]/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-[#E8DCE0] text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3.5 h-3.5 text-[#D6A586]" />
                        <span>{post.likesCount ?? 0}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}

        {tab === 'vision' && isOwnProfile && (() => {
          const groupNames = Array.from(
            new Set(
              visionItems
                .map((i) => (i.groupName || '').trim())
                .filter(Boolean),
            ),
          );
          const activeFilter =
            visionGroupFilter === 'all' || groupNames.includes(visionGroupFilter)
              ? visionGroupFilter
              : 'all';
          const filteredVision =
            activeFilter === 'all'
              ? visionItems
              : visionItems.filter((i) => (i.groupName || '').trim() === activeFilter);

          if (visionItems.length === 0) {
            return (
              <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 text-center space-y-3">
                <p className="font-serif italic text-2xl text-[#E8DCE0]">vision board is empty</p>
                <button
                  type="button"
                  onClick={() => onNavigate('journal')}
                  className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                >
                  open vision board
                </button>
              </div>
            );
          }

          return (
            <div className="space-y-4">
              {groupNames.length > 0 && (
                <div className="flex items-center gap-1 p-1 bg-[#1D1C1A] border border-[#6F4B3B]/50 overflow-x-auto max-w-full w-fit rounded-xs">
                  <button
                    type="button"
                    onClick={() => setVisionGroupFilter('all')}
                    className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-xs ${
                      activeFilter === 'all'
                        ? 'bg-[#E8DCE0] text-[#161210] font-medium'
                        : 'text-[#B4A4C9] hover:text-[#E8DCE0]'
                    }`}
                  >
                    all ({visionItems.length})
                  </button>
                  {groupNames.map((gName) => {
                    const count = visionItems.filter((i) => (i.groupName || '').trim() === gName).length;
                    return (
                      <button
                        key={gName}
                        type="button"
                        onClick={() => setVisionGroupFilter(gName)}
                        className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-xs ${
                          activeFilter === gName
                            ? 'bg-[#E8DCE0] text-[#161210] font-medium'
                            : 'text-[#B4A4C9] hover:text-[#E8DCE0]'
                        }`}
                      >
                        {gName} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
                {filteredVision.map((item) => (
                  <div
                    key={item.id}
                    className="relative aspect-square bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-xs overflow-hidden group"
                  >
                    {item.imageUrl ? (
                      <div className="film-photo-frame w-full h-full">
                        <img
                          src={item.imageUrl}
                          alt={item.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover contrast-[0.96] saturate-[0.93]"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full p-3 sm:p-5 bg-gradient-to-b from-[#1D1C1A] to-[#2A2E2B] flex items-center justify-center text-center">
                        <p className="font-serif italic text-xs sm:text-base text-[#E8DCE0] line-clamp-4">
                          “{item.intention}”
                        </p>
                      </div>
                    )}
                    {item.groupName?.trim() && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 text-[10px] bg-[#161210]/85 text-[#E8DCE0] rounded-xs max-w-[75%] truncate">
                        {item.groupName.trim()}
                      </span>
                    )}
                    {onDeleteVision && (
                      <button
                        type="button"
                        onClick={() => void onDeleteVision(item.id)}
                        aria-label={`delete ${item.caption}`}
                        title="remove from vision board"
                        className="absolute top-2 right-2 p-1.5 bg-[#161210]/85 border border-[#6F4B3B]/70 text-[#E8DCE0] hover:text-[#D6A586] hover:border-[#D6A586] rounded-xs transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {tab === 'playlists' && isOwnProfile && (
          playlists.length === 0 ? (
            <div className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-12 text-center space-y-3">
              <p className="font-serif italic text-2xl text-[#E8DCE0]">no playlists created yet</p>
              <button
                type="button"
                onClick={() => onNavigate('playlists')}
                className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
              >
                create a playlist
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onNavigate('playlists')}
                  className="bg-[#1D1C1A] border border-[#6F4B3B]/50 rounded-sm p-5 text-left hover:border-[#D6A586] transition-colors space-y-2 cursor-pointer"
                >
                  <p className="text-xs text-[#D6A586] tabular-nums">
                    {pl.subliminalIds.length} tracks
                  </p>
                  <h3 className="font-serif text-xl text-[#E8DCE0]">{pl.name}</h3>
                  {pl.description && (
                    <p className="text-xs text-[#C7B6D4] line-clamp-2">{pl.description}</p>
                  )}
                </button>
              ))}
            </div>
          )
        )}
      </div>

      {/* Instagram-style Post Detail Modal */}
      {activeSelectedPost && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setSelectedPost(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeSelectedPost.subliminalTitle || 'feed post'}
        >
          <div
            className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-3xl w-full grid grid-cols-1 md:grid-cols-2 overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="bg-[#161210] border-b md:border-b-0 md:border-r border-[#6F4B3B]/45 flex items-center justify-center min-h-[240px]">
              {activeSelectedPost.imageUrl && isValidJournalPhotoUrl(activeSelectedPost.imageUrl) ? (
                <div className="film-photo-frame w-full h-full">
                  <img
                    src={activeSelectedPost.imageUrl}
                    alt={activeSelectedPost.subliminalTitle || 'feed post'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-[460px] object-cover contrast-[0.96] saturate-[0.93]"
                  />
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <p className="text-xs text-[#D6A586]">
                    {[activeSelectedPost.category, activeSelectedPost.timeframe]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="font-serif italic text-2xl text-[#E8DCE0] line-clamp-4">
                    {activeSelectedPost.subliminalTitle || activeSelectedPost.story}
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#2A2E2B]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {resolvedAvatar ? (
                      <img
                        src={resolvedAvatar}
                        alt={resolvedDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93]"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#2A2E2B] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-xs text-[#D6A586]">
                        {resolvedDisplayName.slice(0, 1).toLowerCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#E8DCE0] inline-flex items-center gap-1.5 max-w-full">
                        <span className="truncate">@{resolvedHandle}</span>
                        {isVerifiedProfile({
                          isCreator: viewedProfile?.isCreator,
                          handle: resolvedHandle,
                          followersCount: resolvedFollowersCount,
                        }) && (
                          <VerifiedBadge
                            kind={
                              isCreatorProfile({
                                isCreator: viewedProfile?.isCreator,
                                handle: resolvedHandle,
                              })
                                ? 'creator'
                                : 'verified'
                            }
                            size="xs"
                          />
                        )}
                      </p>
                      <p className="text-[11px] text-[#C7B6D4]">
                        {[activeSelectedPost.category, activeSelectedPost.timeframe]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPost(null)}
                    aria-label="close post"
                    className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {activeSelectedPost.subliminalTitle && (
                    <h3 className="font-serif text-xl text-[#E8DCE0]">
                      {activeSelectedPost.subliminalTitle}
                    </h3>
                  )}
                  <HashtagStory
                    story={activeSelectedPost.story}
                    hashtags={activeSelectedPost.hashtags}
                    onSelectHashtag={(tag) => {
                      setSelectedPost(null);
                      onOpenHashtag(tag);
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#2A2E2B] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireSignIn();
                      return;
                    }
                    void onToggleLikeResult(activeSelectedPost);
                  }}
                  className={`inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                    likedResultIds.has(activeSelectedPost.id)
                      ? 'text-[#D6A586] font-medium'
                      : 'text-[#C7B6D4] hover:text-[#E8DCE0]'
                  }`}
                >
                  <ThumbsUp
                    className={`w-3.5 h-3.5 ${
                      likedResultIds.has(activeSelectedPost.id) ? 'fill-[#D6A586]' : ''
                    }`}
                  />
                  <span>{activeSelectedPost.likesCount ?? 0} likes</span>
                </button>

                {currentUid && activeSelectedPost.ownerId === currentUid ? (
                  <div className="flex items-center gap-4">
                    {onUpdateResult && (
                      <button
                        type="button"
                        onClick={() => setEditingPost(activeSelectedPost)}
                        className="inline-flex items-center gap-1 text-[#B4A4C9] hover:text-[#D6A586] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = activeSelectedPost.id;
                        setSelectedPost(null);
                        void onDeleteResult(targetId);
                      }}
                      className="inline-flex items-center gap-1 text-[#B4A4C9] hover:text-[#D6A586] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>delete</span>
                    </button>
                  </div>
                ) : (
                  activeSelectedPost.ownerId !== currentUid &&
                  onReportTarget && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSignedIn) {
                          onRequireSignIn();
                          return;
                        }
                        onReportTarget({
                          targetType: 'post',
                          targetId: activeSelectedPost.id,
                          parentId: '',
                          targetAuthorId: activeSelectedPost.ownerId,
                          targetAuthorLabel: resolvedHandle
                            ? `@${resolvedHandle}`
                            : resolvedDisplayName,
                          contentSnapshot: [
                            activeSelectedPost.subliminalTitle,
                            activeSelectedPost.story,
                          ]
                            .filter(Boolean)
                            .join(' — '),
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[#B4A4C9] hover:text-[#D6A586] cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>report</span>
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal (no external link fields) */}
      {editOpen && isOwnProfile && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/82 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="edit profile"
        >
          <form
            onSubmit={handleSubmitProfile}
            onClick={(event) => event.stopPropagation()}
            className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-md w-full p-6 space-y-4 shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2A2E2B]">
              <h2 className="font-serif text-2xl text-[#E8DCE0]">edit profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="close edit profile"
                className="p-1 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              {avatarInput && isValidJournalPhotoUrl(avatarInput) ? (
                <img
                  src={avatarInput}
                  alt="avatar preview"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93] shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#2A2E2B] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-2xl text-[#D6A586] shrink-0">
                  {(nameInput || 's').slice(0, 1).toLowerCase()}
                </div>
              )}
              <div className="space-y-1.5 flex-1">
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarFileRef.current?.click()}
                    className="px-3 py-1.5 text-xs bg-[#2A2E2B] border border-[#6F4B3B]/60 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] inline-flex items-center gap-1.5 rounded-xs cursor-pointer"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3 text-[#D6A586]" />
                    )}
                    <span>change photo</span>
                  </button>
                  {avatarInput && (
                    <button
                      type="button"
                      onClick={() => setAvatarInput('')}
                      className="text-xs text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
                    >
                      remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#C7B6D4]">username</span>
              <input
                type="text"
                value={handleInput}
                onChange={(event) =>
                  setHandleInput(event.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))
                }
                maxLength={FIELD_LIMITS.handle}
                required
                className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#C7B6D4]">display name</span>
              <input
                type="text"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                maxLength={60}
                required
                className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#C7B6D4]">bio</span>
              <textarea
                value={bioInput}
                onChange={(event) => setBioInput(event.target.value)}
                maxLength={FIELD_LIMITS.bio}
                rows={3}
                placeholder="share your current focus, mindset, or glow-up notes..."
                className="w-full px-3 py-2 text-sm bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none resize-y"
              />
            </label>

            {editError && <p className="text-xs text-[#D6A586]">{editError}</p>}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 text-xs bg-[#2A2E2B] border border-[#6F4B3B]/55 text-[#C7B6D4] hover:text-[#E8DCE0] rounded-xs cursor-pointer"
              >
                cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile || uploadingAvatar}
                className="px-5 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs disabled:opacity-40 cursor-pointer"
              >
                {savingProfile ? 'saving...' : 'save profile'}
              </button>
            </div>
          </form>
        </div>
      )}
      {followListModal && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFollowListModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={followListModal}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-sm w-full overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#2A2E2B]">
              <h2 className="font-serif text-xl text-[#E8DCE0]">{followListModal}</h2>
              <button
                type="button"
                onClick={() => setFollowListModal(null)}
                aria-label="close list"
                className="p-1 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#2A2E2B]">
              {(() => {
                const listUids =
                  followListModal === 'followers'
                    ? followerUids
                    : isOwnProfile
                      ? Array.from(followingIds)
                      : followingUids;
                if (listUids.length === 0) {
                  return (
                    <p className="p-8 text-center text-xs text-[#B4A4C9]">
                      {followListModal === 'followers'
                        ? 'no followers yet.'
                        : 'not following anyone yet.'}
                    </p>
                  );
                }
                return listUids.map((uidItem) => {
                  const prof = profilesByUid[uidItem];
                  const name = prof?.displayName || 'sweetener listener';
                  const handle = prof?.handle || '';
                  const avatar =
                    prof?.avatarUrl && isValidJournalPhotoUrl(prof.avatarUrl) ? prof.avatarUrl : '';
                  return (
                    <button
                      key={uidItem}
                      type="button"
                      onClick={() => {
                        setFollowListModal(null);
                        onOpenUserProfile(uidItem);
                      }}
                      className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-[#2A2E2B]/65 transition-colors cursor-pointer"
                    >
                      <RankedAvatar
                        src={avatar}
                        alt={name}
                        initial={name.slice(0, 1).toLowerCase()}
                        rank={listenLeaderboard.rankByUid[uidItem]}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">
                            {handle ? `@${handle}` : name}
                          </p>
                          {isVerifiedProfile(prof) && (
                            <VerifiedBadge
                              kind={isCreatorProfile(prof) ? 'creator' : 'verified'}
                              size="xs"
                            />
                          )}
                          {listenLeaderboard.rankByUid[uidItem] && (
                            <span
                              className={`text-[10px] font-medium shrink-0 ${LISTEN_RANK_META[listenLeaderboard.rankByUid[uidItem]].textClass}`}
                            >
                              {LISTEN_RANK_META[listenLeaderboard.rankByUid[uidItem]].shortLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#B4A4C9] truncate">{name}</p>
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      <MessagesModal
        open={messagesOpen}
        onClose={() => setMessagesOpen(false)}
        isSignedIn={isSignedIn}
        currentUid={currentUid}
        initialPeerUid={messagesPeerUid}
        conversations={conversations}
        profilesByUid={profilesByUid}
        moderationStatus={moderationStatus}
        onRequireSignIn={onRequireSignIn}
        onOpenUserProfile={onOpenUserProfile}
        onSendDirectMessage={onSendDirectMessage}
        onReportMessage={onReportTarget}
      />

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
      />

      {/* Story-style Results Reader Modal */}
      {resultsStoryIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/90 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setResultsStoryIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="results story viewer"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-[#1D1C1A] border border-[#6F4B3B]/70 rounded-sm w-full max-w-md overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.75)] flex flex-col max-h-[88vh]"
          >
            {/* Segmented Story Progress Bars */}
            {userPosts.length > 0 && (
              <div className="px-4 pt-3.5 flex items-center gap-1.5">
                {userPosts.map((postItem, idx) => (
                  <button
                    key={postItem.id}
                    type="button"
                    onClick={() => setResultsStoryIndex(idx)}
                    aria-label={`view result ${idx + 1} of ${userPosts.length}`}
                    className={`h-1 flex-1 transition-colors cursor-pointer ${
                      idx <= resultsStoryIndex
                        ? 'bg-[#D6A586]'
                        : 'bg-[#6F4B3B]/45 hover:bg-[#6F4B3B]/80'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Story Header */}
            <div className="px-5 py-3.5 border-b border-[#2A2E2B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <RankedAvatar
                  src={resolvedAvatar}
                  alt={resolvedDisplayName}
                  initial={resolvedDisplayName.slice(0, 1).toLowerCase()}
                  rank={viewedRank}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-medium text-[#E8DCE0] truncate">@{resolvedHandle}</p>
                    {isVerifiedProfile({
                      isCreator: viewedProfile?.isCreator,
                      handle: resolvedHandle,
                      followersCount: resolvedFollowersCount,
                    }) && (
                      <VerifiedBadge
                        kind={
                          isCreatorProfile({
                            isCreator: viewedProfile?.isCreator,
                            handle: resolvedHandle,
                          })
                            ? 'creator'
                            : 'verified'
                        }
                        size="xs"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-[#C7B6D4] tabular-nums">
                    {userPosts.length > 0
                      ? `result ${resultsStoryIndex + 1} of ${userPosts.length}`
                      : 'posted results'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResultsStoryIndex(null)}
                aria-label="close results story"
                className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userPosts.length === 0 ? (
              <div className="p-10 text-center space-y-4">
                <p className="font-serif italic text-2xl text-[#E8DCE0]">no results posted yet</p>
                <p className="text-xs text-[#C7B6D4] leading-relaxed">
                  {isOwnProfile
                    ? 'share your shifts in the feed and every post you share will appear in this results story.'
                    : `@${resolvedHandle} has not posted any results yet.`}
                </p>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setResultsStoryIndex(null);
                      setComposerOpen(true);
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                  >
                    post a result
                  </button>
                )}
              </div>
            ) : (() => {
              const safeIndex = Math.min(resultsStoryIndex, userPosts.length - 1);
              const storyPost = userPosts[safeIndex];
              const hasPhoto = Boolean(
                storyPost.imageUrl && isValidJournalPhotoUrl(storyPost.imageUrl),
              );
              return (
                <>
                  <div className="overflow-y-auto flex-1">
                    {hasPhoto && storyPost.imageUrl && (
                      <div className="film-photo-frame w-full max-h-72 bg-[#161210] border-b border-[#2A2E2B]">
                        <img
                          src={storyPost.imageUrl}
                          alt={storyPost.subliminalTitle || 'result photo'}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-72 object-cover contrast-[0.96] saturate-[0.93]"
                        />
                      </div>
                    )}
                    <div className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D6A586]">
                        <span>{storyPost.category}</span>
                        {storyPost.timeframe && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{storyPost.timeframe}</span>
                          </>
                        )}
                      </div>
                      {storyPost.subliminalTitle && (
                        <h3 className="font-serif text-2xl text-[#E8DCE0] leading-snug">
                          {storyPost.subliminalTitle}
                        </h3>
                      )}
                      <HashtagStory
                        story={storyPost.story}
                        hashtags={storyPost.hashtags}
                        onSelectHashtag={(tag) => {
                          setResultsStoryIndex(null);
                          onOpenHashtag(tag);
                        }}
                      />
                    </div>
                  </div>

                  {/* Story Controls & Like Footer */}
                  <div className="px-5 py-3.5 border-t border-[#2A2E2B] flex items-center justify-between gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSignedIn) {
                          onRequireSignIn();
                          return;
                        }
                        void onToggleLikeResult(storyPost);
                      }}
                      className={`inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                        likedResultIds.has(storyPost.id)
                          ? 'text-[#D6A586] font-medium'
                          : 'text-[#C7B6D4] hover:text-[#E8DCE0]'
                      }`}
                    >
                      <ThumbsUp
                        className={`w-3.5 h-3.5 ${
                          likedResultIds.has(storyPost.id) ? 'fill-[#D6A586]' : ''
                        }`}
                      />
                      <span>{storyPost.likesCount ?? 0}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={userPosts.length <= 1}
                        onClick={() =>
                          setResultsStoryIndex(
                            (safeIndex - 1 + userPosts.length) % userPosts.length,
                          )
                        }
                        aria-label="previous result"
                        className="p-2 bg-[#2A2E2B] border border-[#6F4B3B]/55 text-[#E8DCE0] hover:border-[#D6A586] disabled:opacity-40 rounded-xs cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={userPosts.length <= 1}
                        onClick={() =>
                          setResultsStoryIndex((safeIndex + 1) % userPosts.length)
                        }
                        aria-label="next result"
                        className="p-2 bg-[#2A2E2B] border border-[#6F4B3B]/55 text-[#E8DCE0] hover:border-[#D6A586] disabled:opacity-40 rounded-xs cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Milestone Highlight Story Modal */}
      {activeMilestoneStory && (
        <div
          className="fixed inset-0 z-50 bg-[#161210]/90 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveMilestoneStory(null)}
          role="dialog"
          aria-modal="true"
          aria-label="milestone highlight"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="bg-[#1D1C1A] border border-[#6F4B3B]/70 rounded-sm w-full max-w-sm overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.75)]"
          >
            <div className="px-4 pt-3.5">
              <div className="h-1 w-full bg-[#D6A586]" />
            </div>
            <div className="px-5 py-3.5 border-b border-[#2A2E2B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-medium text-[#E8DCE0] truncate">
                  @{resolvedHandle}
                </span>
                {isVerifiedProfile({
                  isCreator: viewedProfile?.isCreator,
                  handle: resolvedHandle,
                  followersCount: resolvedFollowersCount,
                }) && (
                  <VerifiedBadge
                    kind={
                      isCreatorProfile({
                        isCreator: viewedProfile?.isCreator,
                        handle: resolvedHandle,
                      })
                        ? 'creator'
                        : 'verified'
                    }
                    size="xs"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveMilestoneStory(null)}
                aria-label="close milestone"
                className="p-1 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const isListens = activeMilestoneStory.kind === 'listens';
              const currentValue = isListens ? resolvedTotalListens : resolvedListeningDays;
              const nextGoal = isListens ? nextListenMilestone : nextDayMilestone;
              const progressPct = activeMilestoneStory.unlocked
                ? 100
                : Math.min(
                    100,
                    Math.max(0, Math.round((currentValue / Math.max(1, activeMilestoneStory.target)) * 100)),
                  );

              return (
                <div className="p-7 text-center space-y-5">
                  <div
                    className={`w-24 h-24 mx-auto rounded-full border-2 bg-[#2A2E2B] flex flex-col items-center justify-center ${
                      activeMilestoneStory.unlocked
                        ? isListens
                          ? 'border-[#F3CF7A] text-[#F3CF7A]'
                          : 'border-[#D6A586] text-[#D6A586]'
                        : 'border-dashed border-[#6F4B3B] text-[#B4A4C9]'
                    }`}
                  >
                    {isListens ? (
                      <Headphones className="w-4 h-4 mb-1 opacity-80" />
                    ) : (
                      <Calendar className="w-4 h-4 mb-1 opacity-80" />
                    )}
                    <span className="font-serif italic text-2xl tabular-nums leading-none">
                      {isListens
                        ? formatListenMilestoneShort(activeMilestoneStory.target)
                        : `${activeMilestoneStory.target}d`}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] text-[#C7B6D4]">
                      {activeMilestoneStory.unlocked ? 'milestone unlocked' : 'upcoming milestone'}
                    </p>
                    <h3 className="font-serif text-2xl text-[#E8DCE0] tabular-nums">
                      {isListens
                        ? `${activeMilestoneStory.target.toLocaleString()} listens`
                        : `${activeMilestoneStory.target} days listened`}
                    </h3>
                    <p className="text-xs text-[#B4A4C9] tabular-nums leading-relaxed">
                      {isListens
                        ? `${currentValue.toLocaleString()} total listens recorded · next goal: ${nextGoal.toLocaleString()} listens`
                        : `${currentValue} ${currentValue === 1 ? 'day' : 'days'} listened${isOwnProfile && streakDays > 0 ? ` · ${streakDays}d current streak` : ''} · next goal: ${nextGoal} days`}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <div className="w-full h-1.5 bg-[#2A2E2B] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          isListens ? 'bg-[#F3CF7A]' : 'bg-[#D6A586]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#C7B6D4] text-right tabular-nums">
                      {activeMilestoneStory.unlocked
                        ? 'achieved'
                        : `${currentValue.toLocaleString()} / ${activeMilestoneStory.target.toLocaleString()} (${progressPct}%)`}
                    </p>
                  </div>

                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMilestoneStory(null);
                        onNavigate('playlists');
                      }}
                      className="w-full py-2.5 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                    >
                      open playlists &amp; routine
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
