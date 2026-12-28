import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AccountDataModal } from './components/AccountDataModal';
import { CreatorStudioModal } from './components/CreatorStudioModal';
import { Footer } from './components/Footer';
import { JournalView } from './components/JournalView';
import { LibraryView } from './components/LibraryView';
import { Navbar } from './components/Navbar';
import {
  PlaylistPlayerModal,
  type ActivePlaylistQueue,
} from './components/PlaylistPlayerModal';
import { PlaylistsView } from './components/PlaylistsView';
import { PrivacyConsentModal } from './components/PrivacyConsentModal';
import { PrivacyView } from './components/PrivacyView';
import { ProfileView } from './components/ProfileView';
import { ReportModal, type ReportTarget } from './components/ReportModal';
import { ResultsView } from './components/ResultsView';
import { ShopView } from './components/ShopView';
import { SubliminalDrawer } from './components/SubliminalDrawer';
import { ToastStack } from './components/Toast';
import {
  getPlaylistTheme,
  loadSavedPlaylistTheme,
  savePlaylistTheme,
  type PlaylistThemeId,
} from './lib/playlistThemes';
import {
  auth,
  db,
  deleteCurrentUser,
  handleFirestoreError,
  isVerifiedAdminEmail,
  OperationType,
  reauthenticateWithGoogle,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { buildAccountExportHtml, buildSubliminalTitleMap } from './lib/exportHtml';
import { moderateMessageText, type ModerationContext } from './lib/moderation';
import { LEGACY_SUBLIMINAL_IDS, OLD_CHANNEL_YOUTUBE_IDS } from './lib/seedData';
import {
  computeListenLeaderboard,
  EMPTY_PAYPAL_SETTINGS,
  formatHandle,
  formatMonthKeyLabel,
  getConversationId,
  getListeningDaysCount,
  getTotalListens,
  isCreatorProfile,
  isFreePackageTier,
  isRoutineDayListened,
  FIELD_LIMITS,
  getTodayDateKey,
  MODERATION_REASON_LABELS,
  normalizeHashtag,
  type AffirmationPerspective,
  type AppView,
  type AudioLayer,
  type CommunityResult,
  type Conversation,
  type CreatorRequest,
  type CreatorRequestStatus,
  type CreatorYouTubeVideo,
  type CustomRequest,
  type FeedCategory,
  type GlowUpLog,
  type JournalCategory,
  type JournalEntry,
  type ModeratedUser,
  type ModeratedUserStatus,
  type ModerationReason,
  type ModerationReport,
  type ModerationTargetType,
  type MonthlyWinner,
  type PackageTier,
  type Playlist,
  type PrivateProfile,
  type PublicProfile,
  type RequestStatus,
  type ResultComment,
  type RoutineLog,
  type SavedTrack,
  type ShopPayPalSettings,
  type Subliminal,
  type SubliminalCategory,
  type ToastMessage,
  type VisionCategory,
  type VisionItem,
} from './types';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    window.location.pathname === '/privacy' || window.location.hash === '#privacy'
      ? 'privacy'
      : 'results',
  );
  const handleSelectView = useCallback((view: AppView) => {
    setActiveView(view);
    const nextPath = view === 'privacy' ? '/privacy' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudSubliminals, setCloudSubliminals] = useState<Subliminal[]>([]);
  const [youtubeUploads, setYoutubeUploads] = useState<Subliminal[]>([]);
  const [youtubeSyncing, setYoutubeSyncing] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const autoSyncedSyncKeyRef = useRef<string>('');

  const [selectedSubliminal, setSelectedSubliminal] = useState<Subliminal | null>(null);
  const [activePlaylistQueueMeta, setActivePlaylistQueueMeta] = useState<{
    id: string;
    initialIndex: number;
    isCustomPlaylist: boolean;
  } | null>(null);
  const [playlistPlayerMinimized, setPlaylistPlayerMinimized] = useState(false);
  const [playlistTheme, setPlaylistTheme] = useState<PlaylistThemeId>(() =>
    loadSavedPlaylistTheme(),
  );
  useEffect(() => {
    document.documentElement.setAttribute('data-site-theme', playlistTheme);
  }, [playlistTheme]);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioEditTarget, setStudioEditTarget] = useState<Subliminal | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const [requests, setRequests] = useState<CustomRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [savedTracks, setSavedTracks] = useState<SavedTrack[]>([]);
  const [routineLogs, setRoutineLogs] = useState<RoutineLog[]>([]);
  const [routineLogsLoaded, setRoutineLogsLoaded] = useState(false);
  const [dailySubliminalIds, setDailySubliminalIds] = useState<string[]>([]);
  const [listenCounts, setListenCounts] = useState<Record<string, number>>({});
  const [hasProfileDoc, setHasProfileDoc] = useState(false);
  const [privateProfileLoaded, setPrivateProfileLoaded] = useState(false);
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);
  const pageShellRef = useRef<HTMLDivElement | null>(null);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [visionItems, setVisionItems] = useState<VisionItem[]>([]);
  const [glowUpLogs, setGlowUpLogs] = useState<GlowUpLog[]>([]);
  const [communityResults, setCommunityResults] = useState<CommunityResult[]>([]);
  const [adminAllResults, setAdminAllResults] = useState<CommunityResult[]>([]);
  const [profilesByUid, setProfilesByUid] = useState<Record<string, PublicProfile>>({});
  const [monthlyWinners, setMonthlyWinners] = useState<MonthlyWinner[]>([]);
  const [creatorRequests, setCreatorRequests] = useState<CreatorRequest[]>([]);
  const [votedCreatorRequestIds, setVotedCreatorRequestIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [viewedProfileUid, setViewedProfileUid] = useState<string | null>(null);
  const [activeFeedHashtag, setActiveFeedHashtag] = useState<string | null>(null);
  const [activeFeedSearch, setActiveFeedSearch] = useState<string | null>(null);
  const [feedTab, setFeedTab] = useState<'feed' | 'personal'>('feed');
  const [followingIds, setFollowingIds] = useState<Set<string>>(() => new Set());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [likedResultIds, setLikedResultIds] = useState<Set<string>>(() => new Set());
  const [commentsByResultId, setCommentsByResultId] = useState<Record<string, ResultComment[]>>({});
  const [loadingCommentsIds, setLoadingCommentsIds] = useState<Set<string>>(() => new Set());
  const [paypalSettings, setPaypalSettings] = useState<ShopPayPalSettings>(EMPTY_PAYPAL_SETTINGS);
  const [myModerationStatus, setMyModerationStatus] = useState<ModeratedUser | null>(null);
  const [moderationReports, setModerationReports] = useState<ModerationReport[]>([]);
  const [moderatedUsers, setModeratedUsers] = useState<ModeratedUser[]>([]);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isAdmin = useMemo(() => isVerifiedAdminEmail(user), [user]);

  const cleanCloudSubliminals = useMemo(
    () =>
      cloudSubliminals.filter(
        (item) =>
          !LEGACY_SUBLIMINAL_IDS.includes(item.id) &&
          !OLD_CHANNEL_YOUTUBE_IDS.has(item.youtubeId),
      ),
    [cloudSubliminals],
  );

  const subliminals = useMemo(() => {
    if (youtubeUploads.length === 0) {
      return cleanCloudSubliminals;
    }

    const liveYoutubeIds = new Set(
      youtubeUploads.map((yt) => yt.youtubeId).filter(Boolean),
    );
    const cloudByYtId = new Map<string, Subliminal>();
    cleanCloudSubliminals.forEach((docItem) => {
      if (docItem.youtubeId) {
        cloudByYtId.set(docItem.youtubeId, docItem);
      }
    });

    const orderedFromChannel = youtubeUploads.map((yt) => {
      const cloudMatch = yt.youtubeId ? cloudByYtId.get(yt.youtubeId) : undefined;
      if (!cloudMatch) return yt;
      return {
        ...cloudMatch,
        title: yt.title || cloudMatch.title,
        slug: yt.slug || cloudMatch.slug,
        category: yt.category || cloudMatch.category,
        durationLabel:
          yt.durationLabel && yt.durationLabel !== 'youtube'
            ? yt.durationLabel
            : cloudMatch.durationLabel,
        youtubeUrl: yt.youtubeUrl || cloudMatch.youtubeUrl,
        thumbnailUrl: yt.thumbnailUrl || cloudMatch.thumbnailUrl,
        tagline: yt.tagline || cloudMatch.tagline,
        audioNote: yt.audioNote || cloudMatch.audioNote,
        benefits: yt.benefits.length > 0 ? yt.benefits : cloudMatch.benefits,
        affirmations: yt.affirmations.length > 0 ? yt.affirmations : cloudMatch.affirmations,
      };
    });

    // Keep any custom studio releases that are not tied to an external/old YouTube video
    const customNonChannelDocs = cleanCloudSubliminals.filter(
      (docItem) => !docItem.youtubeId && !liveYoutubeIds.has(docItem.youtubeId),
    );

    return [...orderedFromChannel, ...customNonChannelDocs];
  }, [cleanCloudSubliminals, youtubeUploads]);

  const subliminalNeedsSync = useCallback((existing: Subliminal, fresh: Subliminal) => {
    if (
      existing.youtubeId !== fresh.youtubeId ||
      OLD_CHANNEL_YOUTUBE_IDS.has(existing.youtubeId) ||
      existing.title !== fresh.title ||
      existing.category !== fresh.category ||
      existing.tagline !== fresh.tagline ||
      (existing.audioNote || '') !== (fresh.audioNote || '') ||
      existing.youtubeUrl !== fresh.youtubeUrl ||
      existing.thumbnailUrl !== fresh.thumbnailUrl
    ) {
      return true;
    }
    if (
      fresh.durationLabel &&
      fresh.durationLabel !== 'youtube' &&
      existing.durationLabel !== fresh.durationLabel
    ) {
      return true;
    }
    if (
      JSON.stringify(existing.benefits || []) !== JSON.stringify(fresh.benefits || []) ||
      JSON.stringify(existing.affirmations || []) !== JSON.stringify(fresh.affirmations || [])
    ) {
      return true;
    }
    return false;
  }, []);

  const unsyncedYouTubeUploads = useMemo(() => {
    const cloudByYtId = new Map<string, Subliminal>();
    cloudSubliminals.forEach((item) => {
      if (item.youtubeId) cloudByYtId.set(item.youtubeId, item);
    });
    return youtubeUploads.filter((yt) => {
      if (!yt.youtubeId) return false;
      const byYt = cloudByYtId.get(yt.youtubeId);
      if (!byYt) return true;
      return subliminalNeedsSync(byYt, yt);
    });
  }, [cloudSubliminals, youtubeUploads, subliminalNeedsSync]);

  const cloudSubliminalIds = useMemo(
    () => new Set(cloudSubliminals.map((item) => item.id)),
    [cloudSubliminals],
  );

  const todayKey = getTodayDateKey();
  const completedTodayIds = useMemo(
    () => routineLogs.find((log) => log.dateKey === todayKey)?.completedIds || [],
    [routineLogs, todayKey],
  );

  const pushToast = useCallback((text: string, tone: 'default' | 'error' = 'default') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Load public PayPal checkout settings once on boot
  useEffect(() => {
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'shopSettings', 'paypal'));
        if (snap.exists()) {
          const data = snap.data() as Partial<ShopPayPalSettings>;
          const storedMe = (data.paypalMeUrl || '').trim();
          const resolvedMe =
            !storedMe || storedMe.toLowerCase() === 'https://paypal.me/babydollverse'
              ? EMPTY_PAYPAL_SETTINGS.paypalMeUrl
              : storedMe;
          setPaypalSettings({
            paypalMeUrl: resolvedMe,
            singleFocusUrl: data.singleFocusUrl || '',
            whisperedSoloUrl: data.whisperedSoloUrl || '',
            deluxeBundleUrl: data.deluxeBundleUrl || '',
          });
        }
      } catch {
        // Non-blocking: shop stays usable even if settings have not been saved yet.
      }
    })();
  }, []);

  // Auth listener & private profile initialization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser && currentUser.emailVerified) {
        const profilePath = `users/${currentUser.uid}/privateProfile`;
        const profileRef = doc(db, profilePath, 'info');
        getDoc(profileRef)
          .then((snap) => {
            if (!snap.exists()) {
              return setDoc(profileRef, {
                ownerId: currentUser.uid,
                displayName: (currentUser.displayName || 'sweetener listener').slice(
                  0,
                  FIELD_LIMITS.displayName,
                ),
                email: (currentUser.email || '').slice(0, 160),
                dailyGoalMinutes: 20,
                reminderNote: '',
                dailySubliminalIds: [],
                listenCounts: {},
                privacyPolicyAccepted: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            return undefined;
          })
          .catch((error) => {
            console.error('Could not initialize private profile:', error);
          });

        const publicProfileRef = doc(db, 'publicProfiles', currentUser.uid);
        getDoc(publicProfileRef)
          .then((snap) => {
            if (!snap.exists()) {
              const displayName = (currentUser.displayName || 'sweetener listener').slice(0, 60);
              const handle = formatHandle(
                currentUser.displayName || currentUser.email?.split('@')[0] || 'sweetener',
                currentUser.uid,
              );
              return setDoc(publicProfileRef, {
                ownerId: currentUser.uid,
                handle,
                displayName,
                bio: '',
                avatarUrl: '',
                websiteUrl: '',
                followersCount: 0,
                totalListens: 0,
                listeningDaysCount: 0,
                ...(isVerifiedAdminEmail(currentUser) ? { isCreator: true } : {}),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            return undefined;
          })
          .catch((error) => {
            console.error('Could not initialize public profile:', error);
          });
      }
    });
    return unsubscribe;
  }, []);

  // Public subliminal catalog (one-time load, refreshed after studio mutations)
  const loadPublicCatalog = useCallback(async () => {
    const path = 'subliminals';
    try {
      const snap = await getDocs(query(collection(db, path), limit(100)));
      const items: Subliminal[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Subliminal, 'id'>),
      }));
      setCloudSubliminals(items);
    } catch (error) {
      console.error('Failed to read subliminals catalog:', error);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  // Public approved community results & public profiles
  const loadPublicProfiles = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'publicProfiles'), limit(100)));
      const map: Record<string, PublicProfile> = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data() as PublicProfile;
      });
      setProfilesByUid(map);
    } catch (error) {
      console.error('Failed to load public profiles:', error);
    }
  }, []);

  const loadPublicResults = useCallback(async () => {
    const path = 'communityResults';
    try {
      const snap = await getDocs(
        query(collection(db, path), where('approved', '==', true), limit(50)),
      );
      const items: CommunityResult[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CommunityResult, 'id'>),
      }));
      items.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setCommunityResults(items);
    } catch (error) {
      console.error('Failed to load community results:', error);
    }
  }, []);

  const loadYouTubeUploads = useCallback(async (forceRefresh = false): Promise<Subliminal[]> => {
    try {
      const resp = await fetch(`/api/youtube/uploads${forceRefresh ? '?refresh=1' : ''}`);
      if (!resp.ok) return [];
      const data = (await resp.json()) as { items?: Subliminal[] };
      const items = Array.isArray(data.items) ? data.items : [];
      setYoutubeUploads(items);
      return items;
    } catch {
      return [];
    }
  }, []);

  const loadMonthlyWinners = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'monthlyWinners'), limit(60)));
      const items: MonthlyWinner[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MonthlyWinner, 'id'>),
      }));
      items.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
      setMonthlyWinners(items);
    } catch (error) {
      console.error('Failed to load monthly winners:', error);
    }
  }, []);

  const loadCreatorRequests = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'creatorRequests'), limit(100)));
      const items: CreatorRequest[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CreatorRequest, 'id'>),
      }));
      items.sort((a, b) => {
        const voteDiff = (b.votesCount || 0) - (a.votesCount || 0);
        if (voteDiff !== 0) return voteDiff;
        return (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0);
      });
      setCreatorRequests(items);
    } catch (error) {
      console.error('Failed to load creator requests:', error);
    }
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
    void loadYouTubeUploads(false);
    void loadPublicResults();
    void loadPublicProfiles();
    void loadMonthlyWinners();
    void loadCreatorRequests();
  }, [
    loadPublicCatalog,
    loadYouTubeUploads,
    loadPublicResults,
    loadPublicProfiles,
    loadMonthlyWinners,
    loadCreatorRequests,
  ]);

  // Keep @sweetenershops library automatically updated as new videos are uploaded
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadYouTubeUploads(true);
      }
    }, 5 * 60 * 1000);

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void loadYouTubeUploads(false);
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadYouTubeUploads]);

  // Authenticated real-time user data listeners (strictly gated on authReady + uid)
  const uid = user?.uid || null;
  const verified = user?.emailVerified === true;

  const savedTracksAsSubliminals = useMemo<Subliminal[]>(
    () =>
      savedTracks.map((track) => ({
        id: track.id,
        title: track.title,
        slug: track.id.toLowerCase(),
        category: track.category,
        durationLabel: track.durationLabel,
        youtubeUrl: track.youtubeUrl,
        youtubeId: track.youtubeId,
        thumbnailUrl: track.thumbnailUrl,
        tagline: track.tagline || `${track.title.toLowerCase()} by ${track.creatorHandle}`,
        audioNote: `curated youtube upload by ${track.creatorName} (${track.creatorHandle}).`,
        benefits: [`watch on ${track.creatorHandle} for this creator’s listed benefits.`],
        affirmations: [
          `open the youtube video description on ${track.creatorHandle} for the full affirmation sheet.`,
        ],
        featured: false,
      })),
    [savedTracks],
  );

  const activePlaylistQueue = useMemo<ActivePlaylistQueue | null>(() => {
    if (!user || !verified || !activePlaylistQueueMeta) return null;
    const subliminalMap = new Map<string, Subliminal>();
    subliminals.forEach((item) => subliminalMap.set(item.id, item));
    savedTracksAsSubliminals.forEach((item) => {
      if (!subliminalMap.has(item.id)) subliminalMap.set(item.id, item);
    });

    if (!activePlaylistQueueMeta.isCustomPlaylist) {
      const dailyTracks = dailySubliminalIds
        .map((id) => subliminalMap.get(id))
        .filter((item): item is Subliminal => Boolean(item));
      if (dailyTracks.length === 0) return null;
      return {
        id: '__daily__',
        name: "today's daily routine",
        description: 'daily subliminals queue',
        tracks: dailyTracks,
        initialIndex: activePlaylistQueueMeta.initialIndex,
        isCustomPlaylist: false,
      };
    }

    const found = playlists.find((pl) => pl.id === activePlaylistQueueMeta.id);
    if (!found) return null;
    const plTracks = found.subliminalIds
      .map((id) => subliminalMap.get(id))
      .filter((item): item is Subliminal => Boolean(item));
    if (plTracks.length === 0) return null;
    return {
      id: found.id,
      name: found.name,
      description: found.description,
      tracks: plTracks,
      initialIndex: activePlaylistQueueMeta.initialIndex,
      isCustomPlaylist: true,
    };
  }, [
    user,
    verified,
    activePlaylistQueueMeta,
    subliminals,
    savedTracksAsSubliminals,
    dailySubliminalIds,
    playlists,
  ]);
  const currentPublicProfile = uid ? profilesByUid[uid] || null : null;
  const listenCountsRef = useRef<Record<string, number>>(listenCounts);
  listenCountsRef.current = listenCounts;
  const syncedPublicListensRef = useRef<string>('');
  const syncedPublicDaysRef = useRef<string>('');
  const syncedCreatorFlagRef = useRef<string>('');
  const listenLeaderboard = useMemo(
    () => computeListenLeaderboard(profilesByUid),
    [profilesByUid],
  );
  const myUnredeemedPrize = useMemo(
    () =>
      uid && !isAdmin && !isCreatorProfile(currentPublicProfile)
        ? monthlyWinners.find((w) => w.winnerUid === uid && !w.redeemed) || null
        : null,
    [monthlyWinners, uid, isAdmin, currentPublicProfile],
  );

  // Sync existing user's private listenCounts sum to publicProfiles/{uid}.totalListens so
  // historical listens immediately count toward the gold/silver/bronze leaderboard badges.
  useEffect(() => {
    if (!authReady || !uid || !verified || !hasProfileDoc || !currentPublicProfile) return;
    const actualTotal = getTotalListens(listenCounts);
    const storedTotal =
      typeof currentPublicProfile.totalListens === 'number'
        ? currentPublicProfile.totalListens
        : -1;
    if (storedTotal === actualTotal) return;
    const syncKey = `${uid}:${actualTotal}`;
    if (syncedPublicListensRef.current === syncKey) return;
    syncedPublicListensRef.current = syncKey;

    const patch: Record<string, unknown> = {
      totalListens: actualTotal,
      updatedAt: serverTimestamp(),
    };
    if (typeof currentPublicProfile.bio !== 'string') patch.bio = '';
    if (typeof currentPublicProfile.avatarUrl !== 'string') patch.avatarUrl = '';
    if (typeof currentPublicProfile.websiteUrl !== 'string') patch.websiteUrl = '';

    void updateDoc(doc(db, 'publicProfiles', uid), patch)
      .then(() => {
        setProfilesByUid((prev) => {
          const existing = prev[uid];
          if (!existing) return prev;
          return { ...prev, [uid]: { ...existing, totalListens: actualTotal } };
        });
      })
      .catch((error) => {
        syncedPublicListensRef.current = '';
        console.error('Could not sync public listen count:', error);
      });
  }, [authReady, uid, verified, hasProfileDoc, currentPublicProfile, listenCounts]);

  // Sync distinct days listened count to publicProfiles/{uid}.listeningDaysCount for profile milestones.
  useEffect(() => {
    if (!authReady || !uid || !verified || !routineLogsLoaded || !currentPublicProfile) return;
    const actualDays = getListeningDaysCount(routineLogs);
    const storedDays =
      typeof currentPublicProfile.listeningDaysCount === 'number'
        ? currentPublicProfile.listeningDaysCount
        : -1;
    if (storedDays === actualDays) return;
    const syncKey = `${uid}:${actualDays}`;
    if (syncedPublicDaysRef.current === syncKey) return;
    syncedPublicDaysRef.current = syncKey;

    const patch: Record<string, unknown> = {
      listeningDaysCount: actualDays,
      updatedAt: serverTimestamp(),
    };
    if (typeof currentPublicProfile.bio !== 'string') patch.bio = '';
    if (typeof currentPublicProfile.avatarUrl !== 'string') patch.avatarUrl = '';
    if (typeof currentPublicProfile.websiteUrl !== 'string') patch.websiteUrl = '';

    void updateDoc(doc(db, 'publicProfiles', uid), patch)
      .then(() => {
        setProfilesByUid((prev) => {
          const existing = prev[uid];
          if (!existing) return prev;
          return { ...prev, [uid]: { ...existing, listeningDaysCount: actualDays } };
        });
      })
      .catch((error) => {
        syncedPublicDaysRef.current = '';
        console.error('Could not sync listening days count:', error);
      });
  }, [authReady, uid, verified, routineLogsLoaded, currentPublicProfile, routineLogs]);

  // Mark the verified admin account as the official @sweetenershop creator profile.
  useEffect(() => {
    if (!authReady || !uid || !verified || !isAdmin || !currentPublicProfile) return;
    if (currentPublicProfile.isCreator === true) return;
    if (syncedCreatorFlagRef.current === uid) return;
    syncedCreatorFlagRef.current = uid;

    void updateDoc(doc(db, 'publicProfiles', uid), {
      isCreator: true,
      updatedAt: serverTimestamp(),
    })
      .then(() => {
        setProfilesByUid((prev) => {
          const existing = prev[uid];
          if (!existing) return prev;
          return { ...prev, [uid]: { ...existing, isCreator: true } };
        });
      })
      .catch((error) => {
        syncedCreatorFlagRef.current = '';
        console.error('Could not sync creator badge flag:', error);
      });
  }, [authReady, uid, verified, isAdmin, currentPublicProfile]);

  useEffect(() => {
    if (!authReady || !uid || !verified || creatorRequests.length === 0) {
      setVotedCreatorRequestIds(new Set());
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const checks = await Promise.all(
          creatorRequests.map(async (item) => {
            const snap = await getDoc(doc(db, 'creatorRequests', item.id, 'votes', uid));
            return snap.exists() ? item.id : null;
          }),
        );
        if (!cancelled) {
          setVotedCreatorRequestIds(new Set(checks.filter((id): id is string => Boolean(id))));
        }
      } catch {
        // Non-blocking vote state hydration
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, verified, creatorRequests]);

  useEffect(() => {
    if (!authReady || !uid || !verified || communityResults.length === 0) {
      setLikedResultIds(new Set());
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const checks = await Promise.all(
          communityResults.map(async (item) => {
            const snap = await getDoc(doc(db, 'communityResults', item.id, 'likes', uid));
            return snap.exists() ? item.id : null;
          }),
        );
        if (!cancelled) {
          setLikedResultIds(new Set(checks.filter((id): id is string => Boolean(id))));
        }
      } catch {
        // Non-blocking like state hydration
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, verified, communityResults]);

  useEffect(() => {
    if (!authReady || !uid || !verified) {
      setRequests([]);
      setPlaylists([]);
      setSavedTracks([]);
      setRoutineLogs([]);
      setRoutineLogsLoaded(false);
      setDailySubliminalIds([]);
      setListenCounts({});
      setHasProfileDoc(false);
      setPrivateProfileLoaded(false);
      setPrivacyPolicyAccepted(false);
      setJournalEntries([]);
      setVisionItems([]);
      setGlowUpLogs([]);
      setAdminAllResults([]);
      setFollowingIds(new Set());
      setConversations([]);
      setMyModerationStatus(null);
      setModerationReports([]);
      setModeratedUsers([]);
      return;
    }

    const unsubscribers: (() => void)[] = [];

    // Ensure verified signed-in user has a starter public profile so DMs, follows, and search work cleanly
    let cancelledProfileBoot = false;
    void (async () => {
      try {
        const ref = doc(db, 'publicProfiles', uid);
        const snap = await getDoc(ref);
        if (!snap.exists() && !cancelledProfileBoot) {
          const displayName = (user?.displayName || 'sweetener listener').slice(0, 60);
          const handle = formatHandle(displayName, uid);
          await setDoc(ref, {
            ownerId: uid,
            handle,
            displayName,
            bio: '',
            avatarUrl: '',
            websiteUrl: '',
            followersCount: 0,
            totalListens: 0,
            listeningDaysCount: 0,
            ...(isAdmin ? { isCreator: true } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          const nowTs = Timestamp.now();
          setProfilesByUid((prev) => ({
            ...prev,
            [uid]: {
              ownerId: uid,
              handle,
              displayName,
              bio: '',
              avatarUrl: '',
              websiteUrl: '',
              followersCount: 0,
              totalListens: 0,
              listeningDaysCount: 0,
              ...(isAdmin ? { isCreator: true } : {}),
              createdAt: nowTs,
              updatedAt: nowTs,
            },
          }));
        } else if (snap.exists() && !cancelledProfileBoot) {
          setProfilesByUid((prev) => ({
            ...prev,
            [uid]: snap.data() as PublicProfile,
          }));
        }
      } catch (err) {
        console.error('Failed to ensure public profile:', err);
      }
    })();

    // Current user moderation restriction status (if suspended/removed)
    unsubscribers.push(
      onSnapshot(
        doc(db, 'moderatedUsers', uid),
        (snap) => {
          setMyModerationStatus(snap.exists() ? (snap.data() as ModeratedUser) : null);
        },
        (error) => {
          console.error('Failed to read moderation status:', error);
        },
      ),
    );

    // Following relationships for current user
    const followingPath = `publicProfiles/${uid}/following`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, followingPath), limit(100)),
        (snap) => {
          setFollowingIds(new Set(snap.docs.map((d) => d.id)));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, followingPath),
      ),
    );

    // Direct message conversations for current user
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'conversations'),
          where('participantIds', 'array-contains', uid),
          limit(30),
        ),
        (snap) => {
          const items: Conversation[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Conversation, 'id'>),
          }));
          items.sort(
            (a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0),
          );
          setConversations(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'conversations'),
      ),
    );

    // Private profile preferences (daily routine list + listen counts)
    const profileDocPath = `users/${uid}/privateProfile/info`;
    unsubscribers.push(
      onSnapshot(
        doc(db, 'users', uid, 'privateProfile', 'info'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<PrivateProfile>;
            setHasProfileDoc(true);
            setPrivacyPolicyAccepted(data.privacyPolicyAccepted === true);
            setDailySubliminalIds(
              Array.isArray(data.dailySubliminalIds) ? data.dailySubliminalIds : [],
            );
            setListenCounts(
              data.listenCounts && typeof data.listenCounts === 'object' ? data.listenCounts : {},
            );
          } else {
            setHasProfileDoc(false);
            setPrivacyPolicyAccepted(false);
            setDailySubliminalIds([]);
            setListenCounts({});
          }
          setPrivateProfileLoaded(true);
        },
        (error) => {
          setPrivateProfileLoaded(true);
          handleFirestoreError(error, OperationType.GET, profileDocPath);
        },
      ),
    );

    // Custom requests (scoped to owner unless admin)
    setRequestsLoading(true);
    const reqQuery = isAdmin
      ? query(collection(db, 'customRequests'), limit(50))
      : query(collection(db, 'customRequests'), where('ownerId', '==', uid), limit(50));
    unsubscribers.push(
      onSnapshot(
        reqQuery,
        (snap) => {
          const items: CustomRequest[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomRequest, 'id'>),
          }));
          items.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
          setRequests(items);
          setRequestsLoading(false);
        },
        (error) => {
          setRequestsLoading(false);
          handleFirestoreError(error, OperationType.LIST, 'customRequests');
        },
      ),
    );

    // Playlists
    const playlistsPath = `users/${uid}/playlists`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, playlistsPath), where('ownerId', '==', uid), limit(30)),
        (snap) => {
          const items: Playlist[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Playlist, 'id'>),
          }));
          setPlaylists(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, playlistsPath),
      ),
    );

    // Saved external subliminal creator tracks used inside user playlists
    const savedTracksPath = `users/${uid}/savedTracks`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, savedTracksPath), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const items: SavedTrack[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SavedTrack, 'id'>),
          }));
          setSavedTracks(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, savedTracksPath),
      ),
    );

    // Routine logs
    const routinePath = `users/${uid}/routineLogs`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, routinePath), where('ownerId', '==', uid), limit(120)),
        (snap) => {
          const items: RoutineLog[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RoutineLog, 'id'>),
          }));
          setRoutineLogs(items);
          setRoutineLogsLoaded(true);
        },
        (error) => {
          setRoutineLogsLoaded(true);
          handleFirestoreError(error, OperationType.LIST, routinePath);
        },
      ),
    );

    // Journal entries
    const journalPath = `users/${uid}/journalEntries`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, journalPath), where('ownerId', '==', uid), limit(50)),
        (snap) => {
          const items: JournalEntry[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<JournalEntry, 'id'>),
          }));
          items.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
          setJournalEntries(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, journalPath),
      ),
    );

    // Vision items
    const visionPath = `users/${uid}/visionItems`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, visionPath), where('ownerId', '==', uid), limit(40)),
        (snap) => {
          const items: VisionItem[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VisionItem, 'id'>),
          }));
          setVisionItems(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, visionPath),
      ),
    );

    // Glow-up logs
    const glowPath = `users/${uid}/glowUpLogs`;
    unsubscribers.push(
      onSnapshot(
        query(collection(db, glowPath), where('ownerId', '==', uid), limit(50)),
        (snap) => {
          const items: GlowUpLog[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<GlowUpLog, 'id'>),
          }));
          items.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
          setGlowUpLogs(items);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, glowPath),
      ),
    );

    // Admin view of all community results, reports, and restricted users
    if (isAdmin) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'communityResults'), limit(50)),
          (snap) => {
            const items: CommunityResult[] = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommunityResult, 'id'>),
            }));
            setAdminAllResults(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'communityResults'),
        ),
      );
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'moderationReports'), limit(60)),
          (snap) => {
            const items: ModerationReport[] = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ModerationReport, 'id'>),
            }));
            items.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
            setModerationReports(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'moderationReports'),
        ),
      );
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'moderatedUsers'), limit(60)),
          (snap) => {
            const items: ModeratedUser[] = snap.docs.map((d) => ({
              ...(d.data() as ModeratedUser),
              ownerId: d.id,
            }));
            items.sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
            setModeratedUsers(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'moderatedUsers'),
        ),
      );
    }

    return () => {
      cancelledProfileBoot = true;
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [authReady, uid, verified, isAdmin]);

  // Auth actions
  async function handleSignIn() {
    try {
      await signInWithGoogle();
      pushToast('signed in — your sanctuary is synced.');
    } catch {
      pushToast('sign-in was cancelled or blocked. please try again.', 'error');
    }
  }

  async function handleSignOut() {
    try {
      await signOutUser();
      setStudioOpen(false);
      setAccountModalOpen(false);
      pushToast('signed out safely.');
    } catch {
      pushToast('could not sign out. please try again.', 'error');
    }
  }

  async function handleDownloadUserData() {
    if (!uid || !user) return;
    try {
      const [
        privateSnap,
        publicSnap,
        playlistsSnap,
        routineSnap,
        journalSnap,
        visionSnap,
        glowSnap,
        resultsSnap,
        requestsSnap,
        followersSnap,
        followingSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'users', uid, 'privateProfile', 'info')),
        getDoc(doc(db, 'publicProfiles', uid)),
        getDocs(query(collection(db, `users/${uid}/playlists`), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, `users/${uid}/routineLogs`), where('ownerId', '==', uid), limit(400))),
        getDocs(query(collection(db, `users/${uid}/journalEntries`), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, `users/${uid}/visionItems`), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, `users/${uid}/glowUpLogs`), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, 'communityResults'), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, 'customRequests'), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, `publicProfiles/${uid}/followers`), limit(200))),
        getDocs(query(collection(db, `publicProfiles/${uid}/following`), limit(200))),
      ]);

      const htmlContent = buildAccountExportHtml({
        exportedAt: new Date().toISOString(),
        account: {
          uid,
          email: user.email || '',
          displayName: user.displayName || '',
          createdAt: user.metadata?.creationTime || null,
        },
        publicProfile: publicSnap.exists() ? (publicSnap.data() as PublicProfile) : null,
        privateProfile: privateSnap.exists() ? (privateSnap.data() as Partial<PrivateProfile>) : null,
        playlists: playlistsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Playlist, 'id'>),
        })),
        routineLogs: routineSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RoutineLog, 'id'>),
        })),
        journalEntries: journalSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JournalEntry, 'id'>),
        })),
        visionItems: visionSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VisionItem, 'id'>),
        })),
        glowUpLogs: glowSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GlowUpLog, 'id'>),
        })),
        communityResults: resultsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CommunityResult, 'id'>),
        })),
        customRequests: requestsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CustomRequest, 'id'>),
        })),
        followers: followersSnap.docs.map((d) => d.id),
        following: followingSnap.docs.map((d) => d.id),
        subliminalTitlesById: buildSubliminalTitleMap([
          ...subliminals,
          ...savedTracksAsSubliminals,
        ]),
      });

      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `sweetener-account-backup-${todayKey}.html`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('account archive downloaded as html.');
    } catch (error) {
      console.error('Failed to export account data:', error);
      throw new Error('could not export all account data right now.');
    }
  }

  async function handleDeactivateAccount() {
    if (!uid || !verified) return;
    const path = `publicProfiles/${uid}`;
    const ref = doc(db, 'publicProfiles', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const displayName = (user?.displayName || 'sweetener listener').slice(0, 60);
        const handle = formatHandle(displayName, uid);
        await setDoc(ref, {
          ownerId: uid,
          handle,
          displayName,
          bio: '',
          avatarUrl: '',
          websiteUrl: '',
          followersCount: 0,
          totalListens: 0,
          deactivated: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await updateDoc(ref, {
        deactivated: true,
        updatedAt: serverTimestamp(),
      });
      setProfilesByUid((prev) => {
        const existing = prev[uid];
        if (!existing) return prev;
        return { ...prev, [uid]: { ...existing, deactivated: true } };
      });
      await signOutUser();
      setAccountModalOpen(false);
      setStudioOpen(false);
      handleSelectView('results');
      pushToast('account paused — sign back in anytime to reactivate.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleReactivateAccount() {
    if (!uid || !verified) return;
    const path = `publicProfiles/${uid}`;
    const ref = doc(db, 'publicProfiles', uid);
    try {
      await updateDoc(ref, {
        deactivated: false,
        updatedAt: serverTimestamp(),
      });
      setProfilesByUid((prev) => {
        const existing = prev[uid];
        if (!existing) return prev;
        return { ...prev, [uid]: { ...existing, deactivated: false } };
      });
      pushToast('welcome back — your account is active again.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleDeleteAccountPermanently() {
    if (!uid || !user) return;
    const lastSignInMs = user.metadata?.lastSignInTime
      ? Date.parse(user.metadata.lastSignInTime)
      : 0;
    if (!lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000) {
      await reauthenticateWithGoogle();
    }

    const [
      playlistsSnap,
      savedTracksSnap,
      routineSnap,
      journalSnap,
      visionSnap,
      glowSnap,
      resultsSnap,
      requestsSnap,
      followingSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/playlists`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/savedTracks`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/routineLogs`), where('ownerId', '==', uid), limit(400))),
      getDocs(query(collection(db, `users/${uid}/journalEntries`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/visionItems`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/glowUpLogs`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'communityResults'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'customRequests'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `publicProfiles/${uid}/following`), limit(200))),
    ]);

    // Unfollow active connections atomically so follower counters remain synchronized
    for (const edgeDoc of followingSnap.docs) {
      const targetUid = edgeDoc.id;
      try {
        const targetRef = doc(db, 'publicProfiles', targetUid);
        const targetSnap = await getDoc(targetRef);
        const edgeBatch = writeBatch(db);
        if (targetSnap.exists()) {
          const currentCount = Number(targetSnap.data()?.followersCount ?? 0);
          edgeBatch.delete(doc(db, 'publicProfiles', targetUid, 'followers', uid));
          edgeBatch.update(targetRef, { followersCount: Math.max(0, currentCount - 1) });
        }
        edgeBatch.delete(doc(db, 'publicProfiles', uid, 'following', targetUid));
        await edgeBatch.commit();
      } catch {
        // Non-blocking if target account was already removed
      }
    }

    const deletableRefs = [
      doc(db, 'users', uid, 'privateProfile', 'info'),
      ...playlistsSnap.docs.map((d) => d.ref),
      ...savedTracksSnap.docs.map((d) => d.ref),
      ...routineSnap.docs.map((d) => d.ref),
      ...journalSnap.docs.map((d) => d.ref),
      ...visionSnap.docs.map((d) => d.ref),
      ...glowSnap.docs.map((d) => d.ref),
      ...resultsSnap.docs.map((d) => d.ref),
      ...requestsSnap.docs
        .filter((d) => {
          const status = (d.data() as Partial<CustomRequest>).status;
          return status === 'pending' || status === 'cancelled';
        })
        .map((d) => d.ref),
      doc(db, 'publicProfiles', uid),
    ];

    for (let i = 0; i < deletableRefs.length; i += 400) {
      const chunk = deletableRefs.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((refItem) => batch.delete(refItem));
      await batch.commit();
    }

    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});

    try {
      await deleteCurrentUser();
    } catch (authErr) {
      const code = (authErr as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        await reauthenticateWithGoogle();
        await deleteCurrentUser();
      } else {
        throw authErr;
      }
    }

    setCommunityResults((prev) => prev.filter((item) => item.ownerId !== uid));
    setProfilesByUid((prev) => {
      const next = { ...prev };
      delete next[uid];
      return next;
    });
    setViewedProfileUid(null);
    setAccountModalOpen(false);
    setStudioOpen(false);
    handleSelectView('library');
    pushToast('your account and personal data have been permanently deleted.');
  }

  // Routine helpers
  async function upsertRoutineDay(
    dateKey: string,
    updater: (existing: RoutineLog | undefined) => {
      completedIds: string[];
      hydrated: boolean;
      listened: boolean;
      intention: string;
    },
  ) {
    if (!uid) return;
    const path = `users/${uid}/routineLogs`;
    const ref = doc(db, path, dateKey);
    const existing = routineLogs.find((log) => log.dateKey === dateKey);
    const next = updater(existing);
    try {
      if (existing) {
        await updateDoc(ref, {
          completedIds: next.completedIds.slice(0, FIELD_LIMITS.maxPlaylistTracks),
          hydrated: next.hydrated,
          listened: next.listened,
          intention: next.intention.slice(0, FIELD_LIMITS.intention),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          dateKey,
          completedIds: next.completedIds.slice(0, FIELD_LIMITS.maxPlaylistTracks),
          hydrated: next.hydrated,
          listened: next.listened,
          intention: next.intention.slice(0, FIELD_LIMITS.intention),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${path}/${dateKey}`);
    }
  }

  async function upsertPrivateProfileFields(fields: {
    dailySubliminalIds?: string[];
    listenCounts?: Record<string, number>;
  }) {
    if (!uid || !user) return;
    const path = `users/${uid}/privateProfile/info`;
    const ref = doc(db, 'users', uid, 'privateProfile', 'info');
    try {
      if (hasProfileDoc) {
        await updateDoc(ref, {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          displayName: (user.displayName || 'sweetener listener').slice(0, FIELD_LIMITS.displayName),
          email: (user.email || '').slice(0, 160),
          dailyGoalMinutes: 20,
          reminderNote: '',
          dailySubliminalIds: fields.dailySubliminalIds || [],
          listenCounts: fields.listenCounts || {},
          privacyPolicyAccepted,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleAcceptPrivacyPolicy() {
    if (!uid || !user) return;
    const path = `users/${uid}/privateProfile/info`;
    const ref = doc(db, 'users', uid, 'privateProfile', 'info');
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          privacyPolicyAccepted: true,
          privacyPolicyAcceptedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          displayName: (user.displayName || 'sweetener listener').slice(
            0,
            FIELD_LIMITS.displayName,
          ),
          email: (user.email || '').slice(0, 160),
          dailyGoalMinutes: 20,
          reminderNote: '',
          dailySubliminalIds: [],
          listenCounts: {},
          privacyPolicyAccepted: true,
          privacyPolicyAcceptedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setHasProfileDoc(true);
      setPrivacyPolicyAccepted(true);
      pushToast('welcome to sweetener — your sanctuary is unlocked.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleToggleDailySubliminal(subliminalId: string) {
    const exists = dailySubliminalIds.includes(subliminalId);
    const nextIds = exists
      ? dailySubliminalIds.filter((id) => id !== subliminalId)
      : [...dailySubliminalIds, subliminalId].slice(0, FIELD_LIMITS.maxPlaylistTracks);
    await upsertPrivateProfileFields({ dailySubliminalIds: nextIds });
  }

  async function handleSetDailySubliminals(nextIds: string[]) {
    await upsertPrivateProfileFields({
      dailySubliminalIds: nextIds.slice(0, FIELD_LIMITS.maxPlaylistTracks),
    });
  }

  async function handleRecordListen(subliminalId: string) {
    if (!uid) return;
    const baseCounts = listenCountsRef.current;
    const current = typeof baseCounts[subliminalId] === 'number' ? baseCounts[subliminalId] : 0;
    const nextCounts: Record<string, number> = {
      ...baseCounts,
      [subliminalId]: current + 1,
    };
    listenCountsRef.current = nextCounts;
    const nextTotal = getTotalListens(nextCounts);
    if (Object.keys(nextCounts).length <= 100) {
      await upsertPrivateProfileFields({ listenCounts: nextCounts });
      if (profilesByUid[uid]) {
        syncedPublicListensRef.current = `${uid}:${nextTotal}`;
        setProfilesByUid((prev) => {
          const existing = prev[uid];
          if (!existing) return prev;
          return { ...prev, [uid]: { ...existing, totalListens: nextTotal } };
        });
        void updateDoc(doc(db, 'publicProfiles', uid), {
          totalListens: nextTotal,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          console.error('Could not update public listen count:', error);
        });
      }
    }
    const todayLog = routineLogs.find((log) => log.dateKey === todayKey);
    if (!todayLog || !isRoutineDayListened(todayLog)) {
      await upsertRoutineDay(todayKey, (existing) => ({
        completedIds: existing?.completedIds || [],
        hydrated: existing?.hydrated || false,
        listened: true,
        intention: existing?.intention || '',
      }));
    }
  }

  async function handleToggleCompletedToday(subliminalId: string) {
    await upsertRoutineDay(todayKey, (prev) => {
      const current = prev?.completedIds || [];
      const exists = current.includes(subliminalId);
      const completedIds = exists
        ? current.filter((id) => id !== subliminalId)
        : [...current, subliminalId];
      return {
        completedIds,
        hydrated: prev?.hydrated || false,
        listened: completedIds.length > 0,
        intention: prev?.intention || '',
      };
    });
    pushToast('daily check-in updated.');
  }

  async function handleToggleCalendarDay(dateKey: string) {
    if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || dateKey > todayKey) return;
    const existing = routineLogs.find((log) => log.dateKey === dateKey);
    const wasListened = existing ? isRoutineDayListened(existing) : false;
    await upsertRoutineDay(dateKey, (prev) => ({
      completedIds: prev?.completedIds || [],
      hydrated: prev?.hydrated || false,
      listened: !wasListened,
      intention: prev?.intention || '',
    }));
    pushToast(!wasListened ? 'listening day crossed off.' : 'day unmarked.');
  }

  async function handleToggleHydratedToday() {
    await upsertRoutineDay(todayKey, (existing) => ({
      completedIds: existing?.completedIds || [],
      hydrated: !(existing?.hydrated || false),
      listened: existing ? isRoutineDayListened(existing) : false,
      intention: existing?.intention || '',
    }));
    pushToast('hydration logged.');
  }

  async function handleSaveIntentionToday(intention: string) {
    await upsertRoutineDay(todayKey, (existing) => ({
      completedIds: existing?.completedIds || [],
      hydrated: existing?.hydrated || false,
      listened: existing ? isRoutineDayListened(existing) : false,
      intention,
    }));
    pushToast('today’s intention saved.');
  }

  // Playlist actions
  async function handleCreatePlaylist(name: string, description: string, initialId?: string) {
    if (!uid) return;
    const path = `users/${uid}/playlists`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        name: name.slice(0, FIELD_LIMITS.playlistName),
        description: description.slice(0, FIELD_LIMITS.playlistDescription),
        subliminalIds: initialId ? [initialId] : [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(`playlist “${name}” created.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function handleDeletePlaylist(playlistId: string) {
    if (!uid) return;
    const path = `users/${uid}/playlists/${playlistId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'playlists', playlistId));
      pushToast('playlist removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleToggleTrackInPlaylist(playlistId: string, subliminalId: string) {
    if (!uid) return;
    const pl = playlists.find((item) => item.id === playlistId);
    if (!pl) return;
    const exists = pl.subliminalIds.includes(subliminalId);
    const nextIds = exists
      ? pl.subliminalIds.filter((id) => id !== subliminalId)
      : [...pl.subliminalIds, subliminalId].slice(0, FIELD_LIMITS.maxPlaylistTracks);
    const path = `users/${uid}/playlists/${playlistId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
        subliminalIds: nextIds,
        updatedAt: serverTimestamp(),
      });
      pushToast(exists ? 'removed from playlist.' : `saved to “${pl.name}”.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function ensureSavedCreatorTrack(video: CreatorYouTubeVideo): Promise<string | null> {
    if (!uid) return null;
    if (!/^[a-zA-Z0-9_-]{11}$/.test(video.youtubeId)) return null;
    const trackId = `yt-${video.youtubeId}`;
    const path = `users/${uid}/savedTracks/${trackId}`;
    const ref = doc(db, 'users', uid, 'savedTracks', trackId);
    const payload = {
      title: video.title.slice(0, 120),
      creatorId: video.creatorId.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 64),
      creatorName: video.creatorName.slice(0, 80),
      creatorHandle: video.creatorHandle.slice(0, 60),
      category: video.category,
      durationLabel: video.durationLabel.slice(0, 20),
      youtubeUrl: video.youtubeUrl.startsWith('https://')
        ? video.youtubeUrl.slice(0, 300)
        : `https://youtu.be/${video.youtubeId}`,
      thumbnailUrl: video.thumbnailUrl.startsWith('https://')
        ? video.thumbnailUrl.slice(0, 400)
        : `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`,
      tagline: video.tagline.slice(0, 240),
    };
    try {
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        await setDoc(ref, {
          ownerId: uid,
          youtubeId: video.youtubeId,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return trackId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      return null;
    }
  }

  async function handleToggleCreatorVideoInPlaylist(
    playlistId: string,
    video: CreatorYouTubeVideo,
  ) {
    if (!uid) return;
    const pl = playlists.find((item) => item.id === playlistId);
    if (!pl) return;
    const trackId = `yt-${video.youtubeId}`;
    const exists = pl.subliminalIds.includes(trackId);
    if (!exists) {
      if (pl.subliminalIds.length >= FIELD_LIMITS.maxPlaylistTracks) {
        pushToast('this playlist already has 50 tracks.', 'error');
        return;
      }
      const savedId = await ensureSavedCreatorTrack(video);
      if (!savedId) return;
    }
    await handleToggleTrackInPlaylist(playlistId, trackId);
  }

  async function handleCreatePlaylistWithCreatorVideo(
    name: string,
    video: CreatorYouTubeVideo,
  ) {
    if (!uid) return;
    const savedId = await ensureSavedCreatorTrack(video);
    if (!savedId) return;
    await handleCreatePlaylist(name, '', savedId);
  }

  async function saveMultipleCustomTracks(videos: CreatorYouTubeVideo[]): Promise<string[]> {
    if (!uid || videos.length === 0) return [];
    const seen = new Set<string>();
    const uniqueVideos = videos.filter((video) => {
      if (!/^[a-zA-Z0-9_-]{11}$/.test(video.youtubeId)) return false;
      if (seen.has(video.youtubeId)) return false;
      seen.add(video.youtubeId);
      return true;
    });

    const savedIds: string[] = [];
    for (const video of uniqueVideos) {
      const savedId = await ensureSavedCreatorTrack(video);
      if (savedId) savedIds.push(savedId);
    }
    return savedIds;
  }

  async function handleAddCustomYouTubeVideosToPlaylist(
    playlistId: string,
    videos: CreatorYouTubeVideo[],
  ): Promise<boolean> {
    if (!uid) return false;
    const pl = playlists.find((item) => item.id === playlistId);
    if (!pl) return false;

    const existingSet = new Set(pl.subliminalIds);
    const availableSlots = Math.max(0, FIELD_LIMITS.maxPlaylistTracks - pl.subliminalIds.length);
    if (availableSlots <= 0) {
      pushToast('this playlist already has 50 tracks.', 'error');
      return false;
    }

    const candidates = videos
      .filter((v) => !existingSet.has(`yt-${v.youtubeId}`))
      .slice(0, availableSlots);
    if (candidates.length === 0) {
      pushToast(`all selected tracks are already in “${pl.name}”.`);
      return true;
    }

    const savedIds = await saveMultipleCustomTracks(candidates);
    if (savedIds.length === 0) {
      pushToast('could not save those youtube tracks.', 'error');
      return false;
    }

    const nextIds = [...pl.subliminalIds, ...savedIds].slice(0, FIELD_LIMITS.maxPlaylistTracks);
    const path = `users/${uid}/playlists/${playlistId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
        subliminalIds: nextIds,
        updatedAt: serverTimestamp(),
      });
      pushToast(
        savedIds.length === 1
          ? `added 1 track to “${pl.name}”.`
          : `added ${savedIds.length} tracks to “${pl.name}”.`,
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      return false;
    }
  }

  async function handleCreatePlaylistWithCustomYouTubeVideos(
    name: string,
    description: string,
    videos: CreatorYouTubeVideo[],
  ): Promise<boolean> {
    if (!uid) return false;
    const trimmedName = name.trim().slice(0, FIELD_LIMITS.playlistName);
    if (!trimmedName) return false;

    const savedIds = await saveMultipleCustomTracks(
      videos.slice(0, FIELD_LIMITS.maxPlaylistTracks),
    );
    if (savedIds.length === 0) {
      pushToast('could not save those youtube tracks.', 'error');
      return false;
    }

    const path = `users/${uid}/playlists`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        name: trimmedName,
        description: description.trim().slice(0, FIELD_LIMITS.playlistDescription),
        subliminalIds: savedIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(
        savedIds.length === 1
          ? `playlist “${trimmedName}” created with 1 track.`
          : `playlist “${trimmedName}” created with ${savedIds.length} tracks.`,
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return false;
    }
  }

  async function handleSubmitCreatorRequest(payload: {
    creatorName: string;
    youtubeHandle: string;
    youtubeUrl: string;
    note: string;
  }): Promise<boolean> {
    if (!uid) return false;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return false;
    }
    const path = 'creatorRequests';
    try {
      const reqRef = doc(collection(db, path));
      const voteRef = doc(db, path, reqRef.id, 'votes', uid);
      const batch = writeBatch(db);
      batch.set(reqRef, {
        ownerId: uid,
        creatorName: payload.creatorName.slice(0, FIELD_LIMITS.creatorRequestName),
        youtubeHandle: payload.youtubeHandle.slice(0, FIELD_LIMITS.creatorRequestHandle),
        youtubeUrl: payload.youtubeUrl.slice(0, FIELD_LIMITS.creatorRequestUrl),
        note: payload.note.slice(0, FIELD_LIMITS.creatorRequestNote),
        status: 'requested' as const,
        votesCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(voteRef, { ownerId: uid, createdAt: serverTimestamp() });
      await batch.commit();

      const nowTs = Timestamp.now();
      setCreatorRequests((prev) => [
        {
          id: reqRef.id,
          ownerId: uid,
          creatorName: payload.creatorName.slice(0, FIELD_LIMITS.creatorRequestName),
          youtubeHandle: payload.youtubeHandle.slice(0, FIELD_LIMITS.creatorRequestHandle),
          youtubeUrl: payload.youtubeUrl.slice(0, FIELD_LIMITS.creatorRequestUrl),
          note: payload.note.slice(0, FIELD_LIMITS.creatorRequestNote),
          status: 'requested',
          votesCount: 1,
          createdAt: nowTs,
          updatedAt: nowTs,
        },
        ...prev,
      ]);
      setVotedCreatorRequestIds((prev) => {
        const next = new Set(prev);
        next.add(reqRef.id);
        return next;
      });
      pushToast(`requested “${payload.creatorName}”!`);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return false;
    }
  }

  async function handleToggleVoteCreatorRequest(request: CreatorRequest) {
    if (!uid) return;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return;
    }
    const currentlyVoted = votedCreatorRequestIds.has(request.id);
    const currentVotes = Math.max(0, request.votesCount || 0);
    const nextVotes = currentlyVoted ? Math.max(0, currentVotes - 1) : currentVotes + 1;

    setVotedCreatorRequestIds((prev) => {
      const next = new Set(prev);
      if (currentlyVoted) next.delete(request.id);
      else next.add(request.id);
      return next;
    });
    setCreatorRequests((prev) =>
      prev.map((item) =>
        item.id === request.id ? { ...item, votesCount: nextVotes } : item,
      ),
    );

    const reqRef = doc(db, 'creatorRequests', request.id);
    const voteRef = doc(db, 'creatorRequests', request.id, 'votes', uid);
    try {
      const batch = writeBatch(db);
      if (currentlyVoted) {
        batch.delete(voteRef);
        batch.update(reqRef, { votesCount: nextVotes });
      } else {
        batch.set(voteRef, { ownerId: uid, createdAt: serverTimestamp() });
        batch.update(reqRef, { votesCount: nextVotes });
      }
      await batch.commit();
    } catch (error) {
      setVotedCreatorRequestIds((prev) => {
        const next = new Set(prev);
        if (currentlyVoted) next.add(request.id);
        else next.delete(request.id);
        return next;
      });
      setCreatorRequests((prev) =>
        prev.map((item) =>
          item.id === request.id ? { ...item, votesCount: currentVotes } : item,
        ),
      );
      handleFirestoreError(error, OperationType.UPDATE, `creatorRequests/${request.id}`);
    }
  }

  async function handleUpdateCreatorRequestStatus(
    requestId: string,
    status: CreatorRequestStatus,
  ) {
    if (!isAdmin) return;
    const path = `creatorRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'creatorRequests', requestId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setCreatorRequests((prev) =>
        prev.map((item) => (item.id === requestId ? { ...item, status } : item)),
      );
      pushToast(`creator request marked ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteCreatorRequest(requestId: string) {
    const path = `creatorRequests/${requestId}`;
    try {
      await deleteDoc(doc(db, 'creatorRequests', requestId));
      setCreatorRequests((prev) => prev.filter((item) => item.id !== requestId));
      pushToast('creator request removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  // Shop / Custom Requests actions
  async function handleCreateRequest(payload: {
    displayName: string;
    topic: string;
    packageTier: PackageTier;
    priceUsd: number;
    audioLayer: AudioLayer;
    perspective: AffirmationPerspective;
    details: string;
    rewardMonthKey?: string;
    isPrizeRedemption?: boolean;
  }): Promise<string | null> {
    if (!uid) return null;
    const path = 'customRequests';
    try {
      if (payload.isPrizeRedemption && payload.rewardMonthKey) {
        const monthKey = payload.rewardMonthKey;
        const newReqRef = doc(collection(db, path));
        const winnerRef = doc(db, 'monthlyWinners', monthKey);
        const batch = writeBatch(db);
        batch.set(newReqRef, {
          ownerId: uid,
          displayName: payload.displayName,
          topic: payload.topic,
          packageTier: 'express',
          priceUsd: 0,
          audioLayer:
            payload.audioLayer.trim().slice(0, FIELD_LIMITS.audioLayer) || 'brown noise',
          perspective: payload.perspective,
          details: payload.details,
          status: 'pending',
          creatorNote: '',
          deliveryUrl: '',
          paymentReference: '',
          paymentVerified: false,
          rewardMonthKey: monthKey,
          isPrizeRedemption: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(winnerRef, {
          redeemed: true,
          redeemedRequestId: newReqRef.id,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setMonthlyWinners((prev) =>
          prev.map((w) =>
            w.monthKey === monthKey
              ? { ...w, redeemed: true, redeemedRequestId: newReqRef.id }
              : w,
          ),
        );
        pushToast(
          `free express prize claimed for ${formatMonthKeyLabel(monthKey)}!`,
        );
        return newReqRef.id;
      }

      const ref = await addDoc(collection(db, path), {
        ownerId: uid,
        displayName: payload.displayName,
        topic: payload.topic,
        packageTier: payload.packageTier,
        priceUsd: payload.priceUsd,
        audioLayer: payload.audioLayer.trim().slice(0, FIELD_LIMITS.audioLayer) || 'brown noise',
        perspective: payload.perspective,
        details: payload.details,
        status: 'pending',
        creatorNote: '',
        deliveryUrl: '',
        paymentReference: '',
        paymentVerified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(
        isFreePackageTier(payload.packageTier)
          ? 'topic request submitted for youtube.'
          : 'request saved — complete payment on paypal below.',
      );
      return ref.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return null;
    }
  }

  async function handleAwardMonthlyWinner(payload: {
    monthKey: string;
    winnerUid: string;
  }) {
    if (!uid || !isAdmin) return;
    const target = profilesByUid[payload.winnerUid];
    if (!target) {
      pushToast('could not find that listener profile.');
      return;
    }
    if (isCreatorProfile(target)) {
      pushToast('the creator account is not eligible for the monthly prize.');
      return;
    }
    const path = `monthlyWinners/${payload.monthKey}`;
    try {
      const winnerDocRef = doc(db, 'monthlyWinners', payload.monthKey);
      const existingSnap = await getDoc(winnerDocRef);
      if (existingSnap.exists() && existingSnap.data()?.redeemed === true) {
        pushToast('that month prize has already been redeemed.');
        return;
      }
      const nextData = {
        monthKey: payload.monthKey,
        winnerUid: payload.winnerUid,
        winnerDisplayName: (target.displayName || 'sweetener listener').slice(0, 80),
        winnerHandle: (target.handle || '').slice(0, 32),
        totalListens: Math.max(0, Math.floor(target.totalListens ?? 0)),
        prizeTier: 'express' as const,
        redeemed: false,
        redeemedRequestId: '',
        awardedBy: uid,
      };
      if (existingSnap.exists()) {
        await updateDoc(winnerDocRef, {
          winnerUid: nextData.winnerUid,
          winnerDisplayName: nextData.winnerDisplayName,
          winnerHandle: nextData.winnerHandle,
          totalListens: nextData.totalListens,
          redeemed: false,
          redeemedRequestId: '',
          awardedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(winnerDocRef, {
          ...nextData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const fallbackNow = Timestamp.now();
      setMonthlyWinners((prev) => {
        const filtered = prev.filter((w) => w.monthKey !== payload.monthKey);
        return [
          ...filtered,
          {
            id: payload.monthKey,
            ...nextData,
            createdAt: fallbackNow,
            updatedAt: fallbackNow,
          },
        ].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
      });
      pushToast(
        `awarded ${formatMonthKeyLabel(payload.monthKey)} free express prize to @${nextData.winnerHandle || nextData.winnerDisplayName}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleDeleteMonthlyWinner(monthKey: string) {
    if (!isAdmin) return;
    const path = `monthlyWinners/${monthKey}`;
    try {
      await deleteDoc(doc(db, 'monthlyWinners', monthKey));
      setMonthlyWinners((prev) => prev.filter((w) => w.monthKey !== monthKey));
      pushToast(`removed ${formatMonthKeyLabel(monthKey)} winner record.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleSavePaymentReference(requestId: string, paymentReference: string) {
    const path = `customRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'customRequests', requestId), {
        paymentReference: paymentReference.trim().slice(0, FIELD_LIMITS.paymentReference),
        updatedAt: serverTimestamp(),
      });
      pushToast('payment note saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleUpdateRequestOwner(
    requestId: string,
    payload: {
      topic: string;
      audioLayer: AudioLayer;
      perspective: AffirmationPerspective;
      details: string;
    },
  ) {
    const path = `customRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'customRequests', requestId), {
        topic: payload.topic,
        audioLayer: payload.audioLayer.trim().slice(0, FIELD_LIMITS.audioLayer) || 'brown noise',
        perspective: payload.perspective,
        details: payload.details,
        updatedAt: serverTimestamp(),
      });
      pushToast('request updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleCancelRequest(requestId: string) {
    const path = `customRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'customRequests', requestId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      pushToast('request cancelled.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteRequest(requestId: string) {
    const path = `customRequests/${requestId}`;
    try {
      await deleteDoc(doc(db, 'customRequests', requestId));
      pushToast('request deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  // Journal & Vision Board actions
  async function handleCreateEntry(payload: {
    title: string;
    category: JournalCategory;
    mood: string;
    entryDate: string;
    body: string;
    photoUrls: string[];
  }) {
    if (!uid) return;
    const path = `users/${uid}/journalEntries`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        title: payload.title,
        category: payload.category,
        mood: payload.mood,
        entryDate: payload.entryDate,
        body: payload.body,
        photoUrls: payload.photoUrls.slice(0, FIELD_LIMITS.journalMaxPhotos),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast('journal entry saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function handleUpdateEntry(
    entryId: string,
    payload: {
      title: string;
      category: JournalCategory;
      mood: string;
      entryDate: string;
      body: string;
      photoUrls: string[];
    },
  ) {
    if (!uid) return;
    const path = `users/${uid}/journalEntries/${entryId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'journalEntries', entryId), {
        title: payload.title,
        category: payload.category,
        mood: payload.mood,
        entryDate: payload.entryDate,
        body: payload.body,
        photoUrls: payload.photoUrls.slice(0, FIELD_LIMITS.journalMaxPhotos),
        updatedAt: serverTimestamp(),
      });
      pushToast('journal entry updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteEntry(entryId: string) {
    if (!uid) return;
    const path = `users/${uid}/journalEntries/${entryId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'journalEntries', entryId));
      pushToast('journal entry removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleCreateVision(payload: {
    caption: string;
    intention: string;
    category: VisionCategory;
    imageUrl: string;
    groupName?: string;
  }) {
    if (!uid) return;
    const path = `users/${uid}/visionItems`;
    const cleanGroup = (payload.groupName || '').trim().slice(0, FIELD_LIMITS.visionGroupName);
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        caption: payload.caption,
        intention: payload.intention,
        category: payload.category,
        imageUrl: payload.imageUrl,
        ...(cleanGroup ? { groupName: cleanGroup } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(cleanGroup ? `pinned to “${cleanGroup}”.` : 'pinned to your vision board.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function handleAssignVisionGroup(itemIds: string[], groupName: string) {
    if (!uid || itemIds.length === 0) return;
    const cleanGroup = groupName.trim().slice(0, FIELD_LIMITS.visionGroupName);
    const uniqueIds = Array.from(new Set(itemIds)).slice(0, 200);
    const path = `users/${uid}/visionItems`;
    try {
      const batch = writeBatch(db);
      uniqueIds.forEach((itemId) => {
        batch.update(doc(db, 'users', uid, 'visionItems', itemId), {
          groupName: cleanGroup,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      pushToast(
        cleanGroup
          ? `grouped ${uniqueIds.length} ${uniqueIds.length === 1 ? 'pin' : 'pins'} into “${cleanGroup}”.`
          : `ungrouped ${uniqueIds.length} ${uniqueIds.length === 1 ? 'pin' : 'pins'}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteVision(itemId: string) {
    if (!uid) return;
    const path = `users/${uid}/visionItems/${itemId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'visionItems', itemId));
      pushToast('removed from vision board.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function logAutoModerationFlag(
    context: ModerationContext,
    content: string,
    reason: ModerationReason,
    parentId = '',
  ) {
    if (!uid || !verified || myModerationStatus) return;
    const cleanContent = content.trim().slice(0, FIELD_LIMITS.moderationSnapshot);
    if (!cleanContent) return;

    const targetType: ModerationTargetType =
      context === 'direct_message' ? 'direct_message' : context === 'reply' ? 'reply' : 'post';
    const reporterLabel = (
      currentPublicProfile?.handle
        ? `@${currentPublicProfile.handle}`
        : currentPublicProfile?.displayName || user?.displayName || 'listener'
    ).slice(0, 80);

    try {
      await addDoc(collection(db, 'moderationReports'), {
        reporterId: uid,
        reporterLabel,
        source: 'auto_filter',
        targetType,
        targetId: `auto_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        parentId: parentId || '',
        targetAuthorId: uid,
        targetAuthorLabel: reporterLabel,
        contentSnapshot: cleanContent,
        reason,
        note: 'blocked before sending by automated message moderation.',
        status: 'open',
        resolutionNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking moderation log
    }
  }

  // Feed Posts (YouTube Community layout)
  async function handleShareResult(payload: {
    alias: string;
    authorHandle: string;
    authorAvatarUrl: string;
    subliminalTitle: string;
    category: FeedCategory;
    timeframe: string;
    story: string;
    hashtags: string[];
    imageUrl: string;
  }): Promise<boolean> {
    if (!uid) return false;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return false;
    }

    const combinedText = [payload.subliminalTitle, payload.story].filter(Boolean).join(' ');
    const verdict = await moderateMessageText(combinedText, 'post');
    if (!verdict.allowed) {
      void logAutoModerationFlag('post', combinedText, verdict.reason || 'other');
      pushToast(verdict.message || 'this post does not meet feed guidelines.', 'error');
      return false;
    }

    const path = 'communityResults';
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        alias: payload.alias,
        authorHandle: payload.authorHandle,
        authorAvatarUrl: payload.authorAvatarUrl,
        subliminalTitle: payload.subliminalTitle,
        category: payload.category,
        timeframe: payload.timeframe,
        story: payload.story,
        hashtags: payload.hashtags,
        imageUrl: payload.imageUrl,
        likesCount: 0,
        approved: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast('posted to feed.');
      await loadPublicResults();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return false;
    }
  }

  async function handleUpdateResult(
    resultId: string,
    payload: {
      alias: string;
      authorHandle: string;
      authorAvatarUrl: string;
      subliminalTitle: string;
      category: FeedCategory;
      timeframe: string;
      story: string;
      hashtags: string[];
      imageUrl: string;
    },
  ): Promise<boolean> {
    if (!uid || !verified) return false;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return false;
    }

    const combinedText = [payload.subliminalTitle, payload.story].filter(Boolean).join(' ');
    const verdict = await moderateMessageText(combinedText, 'post');
    if (!verdict.allowed) {
      void logAutoModerationFlag('post', combinedText, verdict.reason || 'other');
      pushToast(verdict.message || 'this post does not meet feed guidelines.', 'error');
      return false;
    }

    const path = `communityResults/${resultId}`;
    try {
      await updateDoc(doc(db, 'communityResults', resultId), {
        alias: payload.alias,
        authorHandle: payload.authorHandle,
        authorAvatarUrl: payload.authorAvatarUrl,
        subliminalTitle: payload.subliminalTitle,
        category: payload.category,
        timeframe: payload.timeframe,
        story: payload.story,
        hashtags: payload.hashtags,
        imageUrl: payload.imageUrl,
        updatedAt: serverTimestamp(),
      });
      const fallbackUpdatedAt = Timestamp.now();
      const applyUpdate = (items: CommunityResult[]) =>
        items.map((item) =>
          item.id === resultId
            ? {
                ...item,
                alias: payload.alias,
                authorHandle: payload.authorHandle,
                authorAvatarUrl: payload.authorAvatarUrl,
                subliminalTitle: payload.subliminalTitle,
                category: payload.category,
                timeframe: payload.timeframe,
                story: payload.story,
                hashtags: payload.hashtags,
                imageUrl: payload.imageUrl,
                updatedAt: fallbackUpdatedAt,
              }
            : item,
        );
      setCommunityResults((prev) => applyUpdate(prev));
      setAdminAllResults((prev) => applyUpdate(prev));
      pushToast('post updated.');
      await loadPublicResults();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      return false;
    }
  }

  async function handleDeleteResult(resultId: string) {
    const path = `communityResults/${resultId}`;
    try {
      await deleteDoc(doc(db, 'communityResults', resultId));
      pushToast('post deleted.');
      await loadPublicResults();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleToggleLikeResult(result: CommunityResult) {
    if (!uid) return;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return;
    }
    const resultRef = doc(db, 'communityResults', result.id);
    const likeRef = doc(db, 'communityResults', result.id, 'likes', uid);
    const currentlyLiked = likedResultIds.has(result.id);
    const currentLikes = result.likesCount ?? 0;
    const nextLikes = currentlyLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1;

    setLikedResultIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(result.id);
      else next.add(result.id);
      return next;
    });
    setCommunityResults((prev) =>
      prev.map((item) => (item.id === result.id ? { ...item, likesCount: nextLikes } : item)),
    );

    try {
      const batch = writeBatch(db);
      if (currentlyLiked) {
        batch.delete(likeRef);
        batch.update(resultRef, { likesCount: nextLikes });
      } else {
        batch.set(likeRef, { ownerId: uid, createdAt: serverTimestamp() });
        batch.update(resultRef, { likesCount: nextLikes });
      }
      await batch.commit();
    } catch (error) {
      // Revert optimistic state on error
      setLikedResultIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(result.id);
        else next.delete(result.id);
        return next;
      });
      setCommunityResults((prev) =>
        prev.map((item) => (item.id === result.id ? { ...item, likesCount: currentLikes } : item)),
      );
      handleFirestoreError(error, OperationType.UPDATE, `communityResults/${result.id}`);
    }
  }

  const handleLoadComments = useCallback(async (resultId: string) => {
    setLoadingCommentsIds((prev) => {
      const next = new Set(prev);
      next.add(resultId);
      return next;
    });
    try {
      const snap = await getDocs(
        query(collection(db, 'communityResults', resultId, 'comments'), limit(50)),
      );
      const items: ResultComment[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ResultComment, 'id'>),
      }));
      items.sort((a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
      setCommentsByResultId((prev) => ({ ...prev, [resultId]: items }));
    } catch (error) {
      console.error('Failed to load post comments:', error);
    } finally {
      setLoadingCommentsIds((prev) => {
        const next = new Set(prev);
        next.delete(resultId);
        return next;
      });
    }
  }, []);

  async function handleAddComment(resultId: string, bodyText: string): Promise<boolean> {
    if (!uid || !user) return false;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return false;
    }

    const cleanBody = bodyText.trim().slice(0, FIELD_LIMITS.commentBody);
    if (!cleanBody) return false;

    const verdict = await moderateMessageText(cleanBody, 'reply');
    if (!verdict.allowed) {
      void logAutoModerationFlag('reply', cleanBody, verdict.reason || 'other', resultId);
      pushToast(verdict.message || 'this reply does not meet feed guidelines.', 'error');
      return false;
    }

    const path = `communityResults/${resultId}/comments`;
    try {
      const authorName = (
        currentPublicProfile?.displayName ||
        user.displayName ||
        'sweetener listener'
      ).slice(0, 60);
      const authorHandle = (
        currentPublicProfile?.handle ||
        formatHandle(authorName, uid)
      ).slice(0, 32);
      const authorAvatarUrl = currentPublicProfile?.avatarUrl || '';
      await addDoc(collection(db, path), {
        ownerId: uid,
        authorName,
        authorHandle,
        authorAvatarUrl,
        body: cleanBody,
        createdAt: serverTimestamp(),
      });
      await handleLoadComments(resultId);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return false;
    }
  }

  async function handleDeleteComment(resultId: string, commentId: string) {
    const path = `communityResults/${resultId}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, 'communityResults', resultId, 'comments', commentId));
      await handleLoadComments(resultId);
      pushToast('reply removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleSavePublicProfile(payload: {
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    websiteUrl: string;
  }) {
    if (!uid) return;
    const path = `publicProfiles/${uid}`;
    const ref = doc(db, 'publicProfiles', uid);
    try {
      const existing = profilesByUid[uid];
      if (existing) {
        await updateDoc(ref, {
          handle: payload.handle,
          displayName: payload.displayName,
          bio: payload.bio,
          avatarUrl: payload.avatarUrl,
          websiteUrl: payload.websiteUrl,
          ...(isAdmin ? { isCreator: true } : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          handle: payload.handle,
          displayName: payload.displayName,
          bio: payload.bio,
          avatarUrl: payload.avatarUrl,
          websiteUrl: payload.websiteUrl,
          followersCount: 0,
          totalListens: 0,
          ...(isAdmin ? { isCreator: true } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const fallbackNow = Timestamp.now();
      setProfilesByUid((prev) => ({
        ...prev,
        [uid]: {
          ownerId: uid,
          ...payload,
          followersCount: existing?.followersCount ?? 0,
          totalListens: existing?.totalListens ?? 0,
          listeningDaysCount: existing?.listeningDaysCount ?? 0,
          isCreator: isAdmin ? true : existing?.isCreator,
          createdAt: existing?.createdAt || fallbackNow,
          updatedAt: fallbackNow,
        },
      }));
      pushToast('profile saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  function handleOpenUserProfile(targetUid: string) {
    setViewedProfileUid(targetUid);
    handleSelectView('profile');
  }

  function handleSelectFeedHashtag(tag: string | null) {
    const clean = tag ? normalizeHashtag(tag) : '';
    setActiveFeedHashtag(clean || null);
    if (clean) {
      setActiveFeedSearch(null);
      setFeedTab('feed');
      handleSelectView('results');
    }
  }

  function handleSelectFeedSearch(topicQuery: string | null) {
    const clean = topicQuery?.trim() || '';
    setActiveFeedSearch(clean || null);
    if (clean) {
      setActiveFeedHashtag(null);
      setFeedTab('feed');
      handleSelectView('results');
    }
  }

  async function handleToggleFollow(targetUid: string) {
    if (!uid || !verified || targetUid === uid) return;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return;
    }
    const targetRef = doc(db, 'publicProfiles', targetUid);
    const followerRef = doc(db, 'publicProfiles', targetUid, 'followers', uid);
    const followingRef = doc(db, 'publicProfiles', uid, 'following', targetUid);

    const targetSnap = await getDoc(targetRef);
    if (!targetSnap.exists()) {
      pushToast('this listener has not activated their public profile yet.', 'error');
      return;
    }

    const currentlyFollowing = followingIds.has(targetUid);
    const serverFollowersCount = Number(targetSnap.data()?.followersCount ?? 0);
    const nextCount = currentlyFollowing
      ? Math.max(0, serverFollowersCount - 1)
      : serverFollowersCount + 1;

    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (currentlyFollowing) next.delete(targetUid);
      else next.add(targetUid);
      return next;
    });
    setProfilesByUid((prev) => {
      const existing = prev[targetUid];
      if (!existing) return prev;
      return { ...prev, [targetUid]: { ...existing, followersCount: nextCount } };
    });

    try {
      const batch = writeBatch(db);
      if (currentlyFollowing) {
        batch.delete(followerRef);
        batch.delete(followingRef);
        batch.update(targetRef, { followersCount: nextCount });
      } else {
        batch.set(followerRef, { ownerId: uid, createdAt: serverTimestamp() });
        batch.set(followingRef, { ownerId: uid, targetUid, createdAt: serverTimestamp() });
        batch.update(targetRef, { followersCount: nextCount });
      }
      await batch.commit();
      pushToast(currentlyFollowing ? 'unfollowed.' : 'following.');
    } catch (error) {
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (currentlyFollowing) next.add(targetUid);
        else next.delete(targetUid);
        return next;
      });
      setProfilesByUid((prev) => {
        const existing = prev[targetUid];
        if (!existing) return prev;
        return { ...prev, [targetUid]: { ...existing, followersCount: serverFollowersCount } };
      });
      handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${targetUid}`);
    }
  }

  async function handleSendDirectMessage(recipientUid: string, rawBody: string): Promise<boolean> {
    if (!uid || !verified || recipientUid === uid) return false;
    if (myModerationStatus) {
      pushToast(
        `your account is currently ${myModerationStatus.status}: ${myModerationStatus.reason}`,
        'error',
      );
      return false;
    }

    const cleanBody = rawBody.trim().slice(0, FIELD_LIMITS.directMessageBody);
    if (!cleanBody) return false;

    const convId = getConversationId(uid, recipientUid);
    const verdict = await moderateMessageText(cleanBody, 'direct_message');
    if (!verdict.allowed) {
      void logAutoModerationFlag('direct_message', cleanBody, verdict.reason || 'other', convId);
      pushToast(
        verdict.message || 'this message does not meet community guidelines and was not sent.',
        'error',
      );
      return false;
    }

    const recipientSnap = await getDoc(doc(db, 'publicProfiles', recipientUid));
    if (!recipientSnap.exists()) {
      pushToast('this listener has not activated their public profile yet.', 'error');
      return false;
    }

    // Guarantee sender's public profile exists so conversation rules pass
    const senderProfileRef = doc(db, 'publicProfiles', uid);
    const senderSnap = await getDoc(senderProfileRef);
    if (!senderSnap.exists()) {
      const displayName = (user?.displayName || 'sweetener listener').slice(0, 60);
      const handle = formatHandle(displayName, uid);
      await setDoc(senderProfileRef, {
        ownerId: uid,
        handle,
        displayName,
        bio: '',
        avatarUrl: '',
        websiteUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const convRef = doc(db, 'conversations', convId);
    const msgRef = doc(collection(db, 'conversations', convId, 'messages'));
    const convExists = conversations.some((c) => c.id === convId);
    const preview = cleanBody.slice(0, FIELD_LIMITS.directMessagePreview);

    try {
      const batch = writeBatch(db);
      if (convExists) {
        batch.update(convRef, {
          lastMessageText: preview,
          lastSenderId: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        const sortedParticipants = [uid, recipientUid].sort();
        batch.set(convRef, {
          participantIds: sortedParticipants,
          lastMessageText: preview,
          lastSenderId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(msgRef, {
        senderId: uid,
        body: cleanBody,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
      return false;
    }
  }

  async function handleCreateGlowUpLog(payload: {
    title: string;
    category: SubliminalCategory;
    entryDate: string;
    feeling: string;
    milestoneNote: string;
  }) {
    if (!uid) return;
    const path = `users/${uid}/glowUpLogs`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast('milestone logged.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function handleDeleteGlowUpLog(logId: string) {
    if (!uid) return;
    const path = `users/${uid}/glowUpLogs/${logId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'glowUpLogs', logId));
      pushToast('milestone removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  const handleSyncYouTubeUploads = useCallback(
    async (forceRefresh = true, silent = false) => {
      if (!isAdmin) return;
      setYoutubeSyncing(true);
      const path = 'subliminals';
      try {
        const fresh = forceRefresh ? await loadYouTubeUploads(true) : youtubeUploads;
        const freshById = new Map(fresh.map((item) => [item.id, item]));
        const freshYtIds = new Set(fresh.map((item) => item.youtubeId).filter(Boolean));
        const cloudById = new Map(cloudSubliminals.map((item) => [item.id, item]));
        const cloudByYtId = new Map<string, Subliminal>();
        cloudSubliminals.forEach((item) => {
          if (item.youtubeId) cloudByYtId.set(item.youtubeId, item);
        });

        const batch = writeBatch(db);
        let writeCount = 0;

        // 1. Remove legacy, old-channel, and removed-from-channel documents
        cloudSubliminals.forEach((cloudItem) => {
          const isLegacyId = LEGACY_SUBLIMINAL_IDS.includes(cloudItem.id);
          const isOldChannelYt =
            Boolean(cloudItem.youtubeId) && OLD_CHANNEL_YOUTUBE_IDS.has(cloudItem.youtubeId);
          const isRemovedFromChannel =
            fresh.length > 0 &&
            Boolean(cloudItem.youtubeId) &&
            !freshYtIds.has(cloudItem.youtubeId);

          if ((isLegacyId || isOldChannelYt || isRemovedFromChannel) && !freshById.has(cloudItem.id)) {
            batch.delete(doc(db, path, cloudItem.id));
            writeCount += 1;
          }
        });

        // 2. Create missing channel uploads or update stale/outdated docs in Firestore
        fresh.forEach((item) => {
          if (!item.youtubeId || !/^[a-zA-Z0-9_-]{1,128}$/.test(item.id)) return;
          const safeSlug = /^[a-z0-9-]+$/.test(item.slug)
            ? item.slug.slice(0, FIELD_LIMITS.subliminalSlug)
            : item.id.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, FIELD_LIMITS.subliminalSlug) || 'release';
          const safeFields = {
            title: (item.title || 'untitled release').slice(0, FIELD_LIMITS.subliminalTitle),
            slug: safeSlug,
            category: item.category,
            durationLabel: (item.durationLabel || 'youtube').slice(0, 20),
            youtubeUrl: item.youtubeUrl.slice(0, FIELD_LIMITS.youtubeUrl),
            youtubeId: item.youtubeId.slice(0, 32),
            thumbnailUrl: (item.thumbnailUrl || `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`).slice(0, FIELD_LIMITS.thumbnailUrl),
            tagline: (item.tagline || `${item.title} subliminal release`).slice(0, FIELD_LIMITS.tagline),
            audioNote: (item.audioNote || '').slice(0, FIELD_LIMITS.audioNote),
            benefits: (item.benefits.length > 0 ? item.benefits : [item.title])
              .slice(0, FIELD_LIMITS.maxBenefits)
              .map((b) => b.slice(0, 240)),
            affirmations: (item.affirmations.length > 0 ? item.affirmations : [item.title])
              .slice(0, FIELD_LIMITS.maxAffirmations)
              .map((a) => a.slice(0, 240)),
            featured: item.featured,
          };

          const existingDoc = cloudByYtId.get(item.youtubeId) || cloudById.get(item.id);
          if (!existingDoc) {
            batch.set(doc(db, path, item.id), {
              ...safeFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            writeCount += 1;
          } else if (
            subliminalNeedsSync(existingDoc, {
              ...existingDoc,
              ...safeFields,
            })
          ) {
            batch.update(doc(db, path, existingDoc.id), {
              ...safeFields,
              updatedAt: serverTimestamp(),
            });
            writeCount += 1;
          }
        });

        if (writeCount > 0) {
          await batch.commit();
          await loadPublicCatalog();
          if (!silent) {
            pushToast(`synced library with @sweetenershops (${fresh.length} videos).`);
          }
        } else if (!silent) {
          pushToast('youtube library is already up to date.');
        }
      } catch (error) {
        if (!silent) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } finally {
        setYoutubeSyncing(false);
      }
    },
    [
      isAdmin,
      loadYouTubeUploads,
      youtubeUploads,
      cloudSubliminals,
      loadPublicCatalog,
      pushToast,
      subliminalNeedsSync,
    ],
  );

  // Creator Studio (admin only)
  async function handlePublishStarterCatalog() {
    await handleSyncYouTubeUploads(true, false);
  }

  // Automatically reconcile Firestore catalog with @sweetenershops uploads when creator visits
  useEffect(() => {
    if (!isAdmin || catalogLoading || youtubeUploads.length === 0) return;
    const freshYtIds = new Set(youtubeUploads.map((item) => item.youtubeId).filter(Boolean));
    const hasStaleCloud = cloudSubliminals.some(
      (cloudItem) =>
        LEGACY_SUBLIMINAL_IDS.includes(cloudItem.id) ||
        (Boolean(cloudItem.youtubeId) && OLD_CHANNEL_YOUTUBE_IDS.has(cloudItem.youtubeId)) ||
        (Boolean(cloudItem.youtubeId) && !freshYtIds.has(cloudItem.youtubeId)),
    );
    if (!hasStaleCloud && unsyncedYouTubeUploads.length === 0) return;

    const syncSignature = `${unsyncedYouTubeUploads.map((u) => u.youtubeId).sort().join(',')}::${hasStaleCloud ? 'clean' : 'ok'}`;
    if (autoSyncedSyncKeyRef.current === syncSignature) return;
    autoSyncedSyncKeyRef.current = syncSignature;
    void handleSyncYouTubeUploads(false, true);
  }, [
    isAdmin,
    catalogLoading,
    cloudSubliminals,
    youtubeUploads,
    unsyncedYouTubeUploads,
    handleSyncYouTubeUploads,
  ]);

  async function handleSaveSubliminal(
    payload: Omit<Subliminal, 'createdAt' | 'updatedAt'>,
    isExistingInCloud: boolean,
  ) {
    if (!isAdmin) return;
    const path = `subliminals/${payload.id}`;
    try {
      if (isExistingInCloud) {
        await updateDoc(doc(db, 'subliminals', payload.id), {
          title: payload.title,
          slug: payload.slug,
          category: payload.category,
          durationLabel: payload.durationLabel,
          youtubeUrl: payload.youtubeUrl,
          youtubeId: payload.youtubeId,
          thumbnailUrl: payload.thumbnailUrl,
          tagline: payload.tagline,
          audioNote: payload.audioNote,
          benefits: payload.benefits,
          affirmations: payload.affirmations,
          featured: payload.featured,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'subliminals', payload.id), {
          title: payload.title,
          slug: payload.slug,
          category: payload.category,
          durationLabel: payload.durationLabel,
          youtubeUrl: payload.youtubeUrl,
          youtubeId: payload.youtubeId,
          thumbnailUrl: payload.thumbnailUrl,
          tagline: payload.tagline,
          audioNote: payload.audioNote,
          benefits: payload.benefits,
          affirmations: payload.affirmations,
          featured: payload.featured,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadPublicCatalog();
      setSelectedSubliminal((prev) =>
        prev && prev.id === payload.id ? { ...payload } : prev,
      );
      pushToast(`“${payload.title}” saved.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleDeleteSubliminal(id: string) {
    if (!isAdmin) return;
    const path = `subliminals/${id}`;
    try {
      await deleteDoc(doc(db, 'subliminals', id));
      await loadPublicCatalog();
      pushToast('subliminal removed from catalog.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleUpdateRequestAdmin(
    requestId: string,
    payload: {
      status: RequestStatus;
      creatorNote: string;
      deliveryUrl: string;
      paymentVerified: boolean;
    },
  ) {
    if (!isAdmin) return;
    const path = `customRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'customRequests', requestId), {
        status: payload.status,
        creatorNote: payload.creatorNote.slice(0, FIELD_LIMITS.creatorNote),
        deliveryUrl: payload.deliveryUrl.slice(0, FIELD_LIMITS.deliveryUrl),
        paymentVerified: payload.paymentVerified,
        updatedAt: serverTimestamp(),
      });
      pushToast('request updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleSavePayPalSettings(next: ShopPayPalSettings) {
    if (!isAdmin) return;
    const path = 'shopSettings/paypal';
    try {
      await setDoc(doc(db, 'shopSettings', 'paypal'), {
        paypalMeUrl: next.paypalMeUrl.slice(0, FIELD_LIMITS.paypalUrl),
        singleFocusUrl: next.singleFocusUrl.slice(0, FIELD_LIMITS.paypalUrl),
        whisperedSoloUrl: next.whisperedSoloUrl.slice(0, FIELD_LIMITS.paypalUrl),
        deluxeBundleUrl: next.deluxeBundleUrl.slice(0, FIELD_LIMITS.paypalUrl),
        updatedAt: serverTimestamp(),
      });
      setPaypalSettings({
        paypalMeUrl: next.paypalMeUrl.slice(0, FIELD_LIMITS.paypalUrl),
        singleFocusUrl: next.singleFocusUrl.slice(0, FIELD_LIMITS.paypalUrl),
        whisperedSoloUrl: next.whisperedSoloUrl.slice(0, FIELD_LIMITS.paypalUrl),
        deluxeBundleUrl: next.deluxeBundleUrl.slice(0, FIELD_LIMITS.paypalUrl),
      });
      pushToast('paypal checkout links saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleToggleResultApproved(resultId: string, approved: boolean) {
    if (!isAdmin) return;
    const path = `communityResults/${resultId}`;
    try {
      await updateDoc(doc(db, 'communityResults', resultId), {
        approved,
        updatedAt: serverTimestamp(),
      });
      await loadPublicResults();
      pushToast(approved ? 'result shown publicly.' : 'result hidden from archive.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function handleSubmitReport(
    payload: ReportTarget & { reason: ModerationReason; note: string },
  ) {
    if (!uid || !verified) return;
    if (myModerationStatus) {
      pushToast('restricted accounts cannot submit reports.', 'error');
      return;
    }

    const reporterLabel = (
      currentPublicProfile?.handle
        ? `@${currentPublicProfile.handle}`
        : currentPublicProfile?.displayName || user?.displayName || 'listener'
    ).slice(0, 80);

    const path = 'moderationReports';
    try {
      await addDoc(collection(db, path), {
        reporterId: uid,
        reporterLabel,
        source: 'user_report',
        targetType: payload.targetType,
        targetId: payload.targetId,
        parentId: payload.parentId || '',
        targetAuthorId: payload.targetAuthorId,
        targetAuthorLabel: (payload.targetAuthorLabel || 'listener').slice(0, 80),
        contentSnapshot: (payload.contentSnapshot || 'reported content').slice(
          0,
          FIELD_LIMITS.moderationSnapshot,
        ),
        reason: payload.reason,
        note: payload.note.slice(0, FIELD_LIMITS.moderationNote),
        status: 'open',
        resolutionNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast('report submitted for review.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function handleRestrictUserManual(
    targetUid: string,
    status: ModeratedUserStatus,
    reason: string,
  ) {
    if (!isAdmin || !uid) return;
    const cleanTargetUid = targetUid.trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanTargetUid)) {
      pushToast('enter a valid user id.', 'error');
      return;
    }
    if (cleanTargetUid === uid) {
      pushToast('cannot restrict your own creator account.', 'error');
      return;
    }
    const cleanReason = (reason.trim() || MODERATION_REASON_LABELS.other).slice(
      0,
      FIELD_LIMITS.moderationReason,
    );
    const userModRef = doc(db, 'moderatedUsers', cleanTargetUid);
    const path = `moderatedUsers/${cleanTargetUid}`;

    try {
      const existingSnap = await getDoc(userModRef);
      if (existingSnap.exists()) {
        await updateDoc(userModRef, {
          status,
          reason: cleanReason,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userModRef, {
          ownerId: cleanTargetUid,
          status,
          reason: cleanReason,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (status === 'removed') {
        const postsToHide = adminAllResults.filter(
          (item) => item.ownerId === cleanTargetUid && item.approved !== false,
        );
        if (postsToHide.length > 0) {
          const batch = writeBatch(db);
          postsToHide.forEach((item) => {
            batch.update(doc(db, 'communityResults', item.id), {
              approved: false,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
          await loadPublicResults();
        }
      }

      pushToast(status === 'removed' ? 'user removed from community.' : 'user suspended.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async function handleReinstateUser(userId: string) {
    if (!isAdmin) return;
    const path = `moderatedUsers/${userId}`;
    try {
      await deleteDoc(doc(db, 'moderatedUsers', userId));
      pushToast('user reinstated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async function handleResolveModerationReport(
    report: ModerationReport,
    action: 'dismiss' | 'remove_content' | 'suspend_user' | 'remove_user',
  ) {
    if (!isAdmin || !uid) return;
    const reportRef = doc(db, 'moderationReports', report.id);
    const path = `moderationReports/${report.id}`;

    try {
      if (action === 'dismiss') {
        await updateDoc(reportRef, {
          status: 'dismissed',
          resolutionNote: 'dismissed by creator',
          updatedAt: serverTimestamp(),
        });
        pushToast('report dismissed.');
        return;
      }

      if (action === 'remove_content') {
        if (report.source === 'user_report') {
          try {
            if (report.targetType === 'post') {
              await deleteDoc(doc(db, 'communityResults', report.targetId));
              await loadPublicResults();
            } else if (report.targetType === 'reply' && report.parentId) {
              await deleteDoc(
                doc(db, 'communityResults', report.parentId, 'comments', report.targetId),
              );
              await handleLoadComments(report.parentId);
            } else if (report.targetType === 'direct_message' && report.parentId) {
              await deleteDoc(
                doc(db, 'conversations', report.parentId, 'messages', report.targetId),
              );
            }
          } catch (deleteError) {
            console.warn('Reported target may already be deleted:', deleteError);
          }
        }
        await updateDoc(reportRef, {
          status: 'content_removed',
          resolutionNote: 'content removed by creator',
          updatedAt: serverTimestamp(),
        });
        pushToast('reported content removed.');
        return;
      }

      const targetStatus: ModeratedUserStatus = action === 'remove_user' ? 'removed' : 'suspended';
      const restrictionReason =
        MODERATION_REASON_LABELS[report.reason] || 'feed & message policy violation';
      if (report.targetAuthorId && report.targetAuthorId !== uid) {
        await handleRestrictUserManual(report.targetAuthorId, targetStatus, restrictionReason);
      }
      await updateDoc(reportRef, {
        status: 'user_removed',
        resolutionNote:
          targetStatus === 'removed'
            ? 'user removed by creator'
            : 'user suspended by creator',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }



  const customerVisibleRequests = useMemo(
    () => (uid ? requests.filter((req) => req.ownerId === uid) : []),
    [requests, uid],
  );

  const isDarkFilmView = activeView === 'results' || activeView === 'profile';
  const isPlaylistsView = activeView === 'playlists';
  const isCustomTheme = playlistTheme !== 'classic';
  const isDarkCustomTheme = isCustomTheme && getPlaylistTheme(playlistTheme).isDark;
  const showPrivacyConsentGate = Boolean(
    authReady && uid && verified && (!privateProfileLoaded || !privacyPolicyAccepted),
  );

  useEffect(() => {
    const el = pageShellRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) {
      el.inert = showPrivacyConsentGate;
    }
  }, [showPrivacyConsentGate]);

  function handleChangePlaylistTheme(next: PlaylistThemeId) {
    setPlaylistTheme(next);
    savePlaylistTheme(next);
  }

  return (
    <>
      <div
        ref={pageShellRef}
        aria-hidden={showPrivacyConsentGate || undefined}
        data-pl-theme={isPlaylistsView ? playlistTheme : undefined}
        className={`min-h-screen flex flex-col ${
          isDarkFilmView
            ? 'film-surface bg-[#161210] text-[#E8DCE0]'
            : isPlaylistsView
              ? 'playlists-theme'
              : 'bg-[#FAFAFA] text-[#1C1C1E]'
        } ${showPrivacyConsentGate ? 'pointer-events-none select-none' : ''}`}
      >
      <Navbar
        activeView={activeView}
        onSelectView={handleSelectView}
        darkOverride={isCustomTheme ? isDarkCustomTheme : false}
        user={user}
        publicProfile={currentPublicProfile}
        listenRank={uid ? listenLeaderboard.rankByUid[uid] : undefined}
        isAdmin={isAdmin}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenOwnProfile={() => {
          if (uid) handleOpenUserProfile(uid);
          else handleSelectView('profile');
        }}
        onOpenAccountData={() => {
          if (uid && verified) setAccountModalOpen(true);
          else void handleSignIn();
        }}
        onOpenStudio={() => {
          setStudioEditTarget(null);
          setStudioOpen(true);
        }}
      />

      <main className="flex-1">
        {activeView === 'library' && (
          <LibraryView
            subliminals={subliminals}
            loading={catalogLoading}
            playlists={playlists}
            creatorRequests={creatorRequests}
            votedCreatorRequestIds={votedCreatorRequestIds}
            currentUid={uid}
            isSignedIn={Boolean(user && verified)}
            onRequireSignIn={() => void handleSignIn()}
            onSelectSubliminal={setSelectedSubliminal}
            onToggleCreatorVideoInPlaylist={handleToggleCreatorVideoInPlaylist}
            onCreatePlaylistWithCreatorVideo={handleCreatePlaylistWithCreatorVideo}
            onSubmitCreatorRequest={handleSubmitCreatorRequest}
            onToggleVoteCreatorRequest={handleToggleVoteCreatorRequest}
            onDeleteCreatorRequest={handleDeleteCreatorRequest}
            onNavigate={handleSelectView}
          />
        )}

        {activeView === 'shop' && (
          <ShopView
            isSignedIn={Boolean(user && verified)}
            defaultDisplayName={user?.displayName || ''}
            requests={customerVisibleRequests}
            loading={requestsLoading}
            paypalSettings={paypalSettings}
            unredeemedPrize={myUnredeemedPrize}
            onRequireSignIn={() => void handleSignIn()}
            onCreateRequest={handleCreateRequest}
            onSavePaymentReference={handleSavePaymentReference}
            onUpdateRequest={handleUpdateRequestOwner}
            onCancelRequest={handleCancelRequest}
            onDeleteRequest={handleDeleteRequest}
            onCopySuccess={(msg) => pushToast(msg)}
          />
        )}

        {activeView === 'playlists' && (
          <PlaylistsView
            isSignedIn={Boolean(user && verified)}
            playlistTheme={playlistTheme}
            onChangePlaylistTheme={handleChangePlaylistTheme}
            subliminals={subliminals}
            savedTracks={savedTracksAsSubliminals}
            playlists={playlists}
            routineLogs={routineLogs}
            dailySubliminalIds={dailySubliminalIds}
            listenCounts={listenCounts}
            onRequireSignIn={() => void handleSignIn()}
            onSelectSubliminal={setSelectedSubliminal}
            onToggleDailySubliminal={handleToggleDailySubliminal}
            onSetDailySubliminals={handleSetDailySubliminals}
            onCreatePlaylist={(name, desc) => handleCreatePlaylist(name, desc)}
            onDeletePlaylist={handleDeletePlaylist}
            onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
            onAddCustomYouTubeVideosToPlaylist={handleAddCustomYouTubeVideosToPlaylist}
            onCreatePlaylistWithCustomYouTubeVideos={handleCreatePlaylistWithCustomYouTubeVideos}
            onToggleCompletedToday={handleToggleCompletedToday}
            onToggleCalendarDay={handleToggleCalendarDay}
            onToggleHydratedToday={handleToggleHydratedToday}
            onSaveIntentionToday={handleSaveIntentionToday}
            onOpenPlaylistQueue={(meta) => {
              setActivePlaylistQueueMeta(meta);
              setPlaylistPlayerMinimized(false);
            }}
          />
        )}

        {activeView === 'journal' && (
          <JournalView
            isSignedIn={Boolean(user && verified)}
            entries={journalEntries}
            visionItems={visionItems}
            onRequireSignIn={() => void handleSignIn()}
            onCreateEntry={handleCreateEntry}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onCreateVision={handleCreateVision}
            onAssignVisionGroup={handleAssignVisionGroup}
            onDeleteVision={handleDeleteVision}
          />
        )}

        {activeView === 'results' && (
          <ResultsView
            isSignedIn={Boolean(user && verified)}
            currentUid={uid}
            currentProfile={currentPublicProfile}
            moderationStatus={myModerationStatus}
            profilesByUid={profilesByUid}
            monthlyWinners={monthlyWinners}
            subliminals={subliminals}
            communityResults={communityResults}
            activeTab={feedTab}
            onChangeTab={setFeedTab}
            likedResultIds={likedResultIds}
            commentsByResultId={commentsByResultId}
            loadingCommentsIds={loadingCommentsIds}
            glowUpLogs={glowUpLogs}
            activeHashtag={activeFeedHashtag}
            onSelectHashtag={handleSelectFeedHashtag}
            activeSearchQuery={activeFeedSearch}
            onSelectSearchQuery={handleSelectFeedSearch}
            onRequireSignIn={() => void handleSignIn()}
            onShareResult={handleShareResult}
            onUpdateResult={handleUpdateResult}
            onDeleteResult={handleDeleteResult}
            onToggleLikeResult={handleToggleLikeResult}
            onLoadComments={handleLoadComments}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onReportTarget={setReportTarget}
            onOpenUserProfile={handleOpenUserProfile}
            onCreateGlowUpLog={handleCreateGlowUpLog}
            onDeleteGlowUpLog={handleDeleteGlowUpLog}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            isSignedIn={Boolean(user && verified)}
            isAdmin={isAdmin}
            currentUid={uid}
            currentProfile={currentPublicProfile}
            moderationStatus={myModerationStatus}
            viewedUid={viewedProfileUid || uid}
            viewedProfile={
              (viewedProfileUid || uid) ? profilesByUid[viewedProfileUid || uid || ''] || null : null
            }
            profilesByUid={profilesByUid}
            fallbackDisplayName={user?.displayName || 'sweetener listener'}
            currentUserCreationTime={user?.metadata?.creationTime || null}
            subliminals={subliminals}
            communityResults={communityResults}
            visionItems={visionItems}
            playlists={playlists}
            routineLogs={routineLogs}
            listenCounts={listenCounts}
            unredeemedPrize={myUnredeemedPrize}
            likedResultIds={likedResultIds}
            followingIds={followingIds}
            conversations={conversations}
            onRequireSignIn={() => void handleSignIn()}
            onNavigate={handleSelectView}
            onOpenOwnProfile={() => {
              if (uid) handleOpenUserProfile(uid);
              else void handleSignIn();
            }}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenFeedTab={(nextTab) => {
              setFeedTab(nextTab);
              handleSelectView('results');
            }}
            onOpenHashtag={(tag) => handleSelectFeedHashtag(tag)}
            onOpenTopic={(topicQuery) => handleSelectFeedSearch(topicQuery)}
            onToggleFollow={handleToggleFollow}
            onSendDirectMessage={handleSendDirectMessage}
            onReportTarget={setReportTarget}
            onShareResult={handleShareResult}
            onUpdateResult={handleUpdateResult}
            onDeleteVision={handleDeleteVision}
            onSavePublicProfile={handleSavePublicProfile}
            onOpenAccountData={() => {
              if (uid && verified) setAccountModalOpen(true);
              else void handleSignIn();
            }}
            onReactivateAccount={handleReactivateAccount}
            onToggleLikeResult={handleToggleLikeResult}
            onDeleteResult={handleDeleteResult}
          />
        )}

        {activeView === 'privacy' && <PrivacyView onSelectView={handleSelectView} />}
      </main>

      <Footer
        onSelectView={handleSelectView}
        dark={isCustomTheme ? isDarkCustomTheme : isDarkFilmView}
      />

      <SubliminalDrawer
        subliminal={selectedSubliminal}
        onClose={() => setSelectedSubliminal(null)}
        playlists={playlists}
        completedTodayIds={completedTodayIds}
        isSignedIn={Boolean(user && verified)}
        isAdmin={isAdmin}
        onRequireSignIn={() => void handleSignIn()}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onCreateQuickPlaylist={(name, id) => handleCreatePlaylist(name, '', id)}
        onToggleCompletedToday={handleToggleCompletedToday}
        onRecordListen={handleRecordListen}
        onCopySuccess={() => pushToast('affirmation sheet copied.')}
        onEditInStudio={(item) => {
          setSelectedSubliminal(null);
          setStudioEditTarget(item);
          setStudioOpen(true);
        }}
      />

      {isAdmin && (
        <CreatorStudioModal
          open={studioOpen}
          onClose={() => {
            setStudioOpen(false);
            setStudioEditTarget(null);
          }}
          initialSubliminalToEdit={studioEditTarget}
          subliminals={subliminals}
          hasCloudSubliminals={cloudSubliminals.length > 0}
          allRequests={requests}
          allResults={adminAllResults}
          moderationReports={moderationReports}
          moderatedUsers={moderatedUsers}
          profilesByUid={profilesByUid}
          monthlyWinners={monthlyWinners}
          onAwardMonthlyWinner={handleAwardMonthlyWinner}
          onDeleteMonthlyWinner={handleDeleteMonthlyWinner}
          paypalSettings={paypalSettings}
          onSavePayPalSettings={handleSavePayPalSettings}
          onPublishStarterCatalog={handlePublishStarterCatalog}
          onSyncYouTubeUploads={() => handleSyncYouTubeUploads(true, false)}
          youtubeUploadsCount={youtubeUploads.length}
          unsyncedYouTubeCount={unsyncedYouTubeUploads.length}
          youtubeSyncing={youtubeSyncing}
          onSaveSubliminal={handleSaveSubliminal}
          onDeleteSubliminal={handleDeleteSubliminal}
          onUpdateRequestAdmin={handleUpdateRequestAdmin}
          onToggleResultApproved={handleToggleResultApproved}
          onDeleteResult={handleDeleteResult}
          onResolveModerationReport={handleResolveModerationReport}
          onRestrictUserManual={handleRestrictUserManual}
          onReinstateUser={handleReinstateUser}
          creatorRequests={creatorRequests}
          onUpdateCreatorRequestStatus={handleUpdateCreatorRequestStatus}
          onDeleteCreatorRequest={handleDeleteCreatorRequest}
          cloudSubliminalIds={cloudSubliminalIds}
        />
      )}

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitReport={handleSubmitReport}
      />

      {uid && verified && (
        <AccountDataModal
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          userEmail={user?.email || null}
          handle={
            currentPublicProfile?.handle ||
            formatHandle(user?.displayName || 'sweetener', uid)
          }
          isDeactivated={Boolean(currentPublicProfile?.deactivated)}
          onDownloadData={handleDownloadUserData}
          onDeactivateAccount={handleDeactivateAccount}
          onReactivateAccount={handleReactivateAccount}
          onDeleteAccountPermanently={handleDeleteAccountPermanently}
        />
      )}

      <PlaylistPlayerModal
        queue={activePlaylistQueue}
        minimized={playlistPlayerMinimized}
        onMinimizedChange={setPlaylistPlayerMinimized}
        onClose={() => {
          setActivePlaylistQueueMeta(null);
          setPlaylistPlayerMinimized(false);
        }}
        completedTodayIds={completedTodayIds}
        listenCounts={listenCounts}
        onRecordListen={handleRecordListen}
        onToggleCompletedToday={handleToggleCompletedToday}
        onOpenSheet={(track) => setSelectedSubliminal(track)}
        onRemoveTrack={handleToggleTrackInPlaylist}
      />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>

      <PrivacyConsentModal
        open={showPrivacyConsentGate}
        loading={!privateProfileLoaded}
        userEmail={user?.email || null}
        onAgree={handleAcceptPrivacyPolicy}
        onDeclineSignOut={handleSignOut}
      />
    </>
  );
}
