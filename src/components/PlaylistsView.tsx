import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Link2,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeStreak,
  FIELD_LIMITS,
  formatDateKey,
  formatReadableDate,
  getTodayDateKey,
  isRoutineDayListened,
  type CreatorYouTubeVideo,
  type Playlist,
  type RoutineLog,
  type Subliminal,
} from '../types';
import {
  getPlaylistTheme,
  PLAYLIST_THEMES,
  type PlaylistThemeId,
} from '../lib/playlistThemes';
import { AddCustomYouTubeModal } from './AddCustomYouTubeModal';

interface PlaylistsViewProps {
  isSignedIn: boolean;
  playlistTheme: PlaylistThemeId;
  onChangePlaylistTheme: (theme: PlaylistThemeId) => void;
  subliminals: Subliminal[];
  savedTracks?: Subliminal[];
  playlists: Playlist[];
  routineLogs: RoutineLog[];
  dailySubliminalIds: string[];
  listenCounts: Record<string, number>;
  onRequireSignIn: () => void;
  onSelectSubliminal: (subliminal: Subliminal) => void;
  onRecordListen: (subliminalId: string) => Promise<void>;
  onToggleDailySubliminal: (subliminalId: string) => Promise<void>;
  onSetDailySubliminals: (subliminalIds: string[]) => Promise<void>;
  onCreatePlaylist: (name: string, description: string) => Promise<void>;
  onDeletePlaylist: (playlistId: string) => Promise<void>;
  onToggleTrackInPlaylist: (playlistId: string, subliminalId: string) => Promise<void>;
  onAddCustomYouTubeVideosToPlaylist: (
    playlistId: string,
    videos: CreatorYouTubeVideo[],
  ) => Promise<boolean>;
  onCreatePlaylistWithCustomYouTubeVideos: (
    name: string,
    description: string,
    videos: CreatorYouTubeVideo[],
  ) => Promise<boolean>;
  onToggleCompletedToday: (subliminalId: string) => Promise<void>;
  onToggleCalendarDay: (dateKey: string) => Promise<void>;
  onToggleHydratedToday: () => Promise<void>;
  onSaveIntentionToday: (intention: string) => Promise<void>;
  onOpenPlaylistQueue: (meta: {
    id: string;
    initialIndex: number;
    isCustomPlaylist: boolean;
  }) => void;
}

function ThemePicker({
  activeTheme,
  onSelectTheme,
}: {
  activeTheme: PlaylistThemeId;
  onSelectTheme: (theme: PlaylistThemeId) => void;
}) {
  return (
    <div className="space-y-2.5" role="group" aria-label="site theme">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--pl-subtle)]">site theme</span>
        <span className="text-[11px] text-[var(--pl-muted)]">
          {getPlaylistTheme(activeTheme).caption}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-md">
        {PLAYLIST_THEMES.map((theme) => {
          const isSelected = theme.id === activeTheme;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              aria-pressed={isSelected}
              aria-label={`${theme.label} theme`}
              className="group flex flex-col items-start gap-1.5 text-left cursor-pointer"
            >
              <div
                className={`relative w-full aspect-square overflow-hidden border transition-all ${
                  isSelected
                    ? 'border-[var(--pl-ink)] ring-1 ring-[var(--pl-ink)] ring-offset-1 ring-offset-[var(--pl-bg)]'
                    : 'border-[var(--pl-border-strong)] opacity-80 group-hover:opacity-100'
                }`}
              >
                {theme.imageUrl ? (
                  <img
                    src={theme.imageUrl}
                    alt={`${theme.label} aesthetic preview`}
                    className={`w-full h-full object-cover ${
                      theme.id === 'classic'
                        ? 'object-[50%_38%]'
                        : theme.id === 'blush'
                          ? 'object-[50%_28%]'
                          : theme.id === 'cloud'
                            ? 'object-[50%_42%]'
                            : theme.id === 'olive'
                              ? 'object-[50%_35%]'
                              : 'object-[50%_32%]'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full grid grid-cols-2">
                    <span className="bg-[#FAFAFA]" />
                    <span className="bg-[#1C1C1E]" />
                  </div>
                )}
                {isSelected && (
                  <span className="absolute right-1 bottom-1 w-4 h-4 flex items-center justify-center bg-[var(--pl-accent)] text-[var(--pl-accent-ink)]">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] leading-tight truncate w-full ${
                  isSelected
                    ? 'text-[var(--pl-ink)] font-medium'
                    : 'text-[var(--pl-subtle)] group-hover:text-[var(--pl-ink)]'
                }`}
              >
                {theme.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PlaylistsView({
  isSignedIn,
  playlistTheme,
  onChangePlaylistTheme,
  subliminals,
  savedTracks = [],
  playlists,
  routineLogs,
  dailySubliminalIds,
  listenCounts,
  onRequireSignIn,
  onSelectSubliminal,
  onRecordListen,
  onToggleDailySubliminal,
  onSetDailySubliminals,
  onCreatePlaylist,
  onDeletePlaylist,
  onToggleTrackInPlaylist,
  onAddCustomYouTubeVideosToPlaylist,
  onCreatePlaylistWithCustomYouTubeVideos,
  onToggleCompletedToday,
  onToggleCalendarDay,
  onToggleHydratedToday,
  onSaveIntentionToday,
  onOpenPlaylistQueue,
}: PlaylistsViewProps) {
  const activeTheme = useMemo(() => getPlaylistTheme(playlistTheme), [playlistTheme]);
  const todayKey = getTodayDateKey();
  const todayLog = useMemo(
    () => routineLogs.find((log) => log.dateKey === todayKey) || null,
    [routineLogs, todayKey],
  );
  const streakDays = useMemo(() => computeStreak(routineLogs), [routineLogs]);
  const totalListens = useMemo(
    () =>
      Object.values(listenCounts).reduce(
        (acc, val) => acc + (typeof val === 'number' && val > 0 ? val : 0),
        0,
      ),
    [listenCounts],
  );

  const [intentionDraft, setIntentionDraft] = useState(todayLog?.intention || '');
  const [choosingDaily, setChoosingDaily] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [youtubeModalOpen, setYoutubeModalOpen] = useState(false);
  const [youtubeModalPlaylistId, setYoutubeModalPlaylistId] = useState<string | null>(null);
  const [togglingDateKey, setTogglingDateKey] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    setIntentionDraft(todayLog?.intention || '');
  }, [todayLog?.intention]);

  const routineLogByDate = useMemo(() => {
    const map = new Map<string, RoutineLog>();
    routineLogs.forEach((log) => map.set(log.dateKey, log));
    return map;
  }, [routineLogs]);

  const totalListenedDays = useMemo(
    () => routineLogs.filter((log) => isRoutineDayListened(log)).length,
    [routineLogs],
  );

  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();
  const calendarMonthLabel = calendarMonth
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toLowerCase();
  const currentMonthStart = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, []);
  const isViewingCurrentMonth =
    calendarYear === currentMonthStart.getFullYear() &&
    calendarMonthIndex === currentMonthStart.getMonth();

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(calendarYear, calendarMonthIndex, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
    const cells: Array<{ day: number; dateKey: string } | null> = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(calendarYear, calendarMonthIndex, day);
      cells.push({ day, dateKey: formatDateKey(d) });
    }
    return cells;
  }, [calendarYear, calendarMonthIndex]);

  const monthListenedCount = useMemo(
    () =>
      calendarCells.filter((cell) => {
        if (!cell) return false;
        const log = routineLogByDate.get(cell.dateKey);
        return Boolean(log && isRoutineDayListened(log));
      }).length,
    [calendarCells, routineLogByDate],
  );

  const isTodayCrossedOff = Boolean(todayLog && isRoutineDayListened(todayLog));

  async function handleCalendarToggle(dateKey: string) {
    if (togglingDateKey) return;
    setTogglingDateKey(dateKey);
    try {
      await onToggleCalendarDay(dateKey);
    } finally {
      setTogglingDateKey(null);
    }
  }

  const subliminalMap = useMemo(() => {
    const map = new Map<string, Subliminal>();
    subliminals.forEach((s) => map.set(s.id, s));
    savedTracks.forEach((s) => {
      if (!map.has(s.id)) map.set(s.id, s);
    });
    return map;
  }, [subliminals, savedTracks]);

  const dailyTracks = useMemo(
    () =>
      dailySubliminalIds
        .map((id) => subliminalMap.get(id))
        .filter((item): item is Subliminal => Boolean(item)),
    [dailySubliminalIds, subliminalMap],
  );

  const completedDailyCount = useMemo(
    () => dailyTracks.filter((track) => todayLog?.completedIds.includes(track.id)).length,
    [dailyTracks, todayLog?.completedIds],
  );

  const trackedSubliminals = useMemo(
    () =>
      [...subliminals].sort((a, b) => {
        const diff = (listenCounts[b.id] || 0) - (listenCounts[a.id] || 0);
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      }),
    [subliminals, listenCounts],
  );

  function handlePlayTrack(track: Subliminal) {
    void onRecordListen(track.id);
    onSelectSubliminal(track);
  }

  function handleOpenPlaylistQueue(playlistId: string, startIndex = 0) {
    onOpenPlaylistQueue({ id: playlistId, initialIndex: startIndex, isCustomPlaylist: true });
  }

  function handleOpenDailyQueue(startIndex = 0) {
    onOpenPlaylistQueue({ id: '__daily__', initialIndex: startIndex, isCustomPlaylist: false });
  }

  if (!isSignedIn) {
    return (
      <div className="max-w-6xl mx-auto px-6 pt-12 pb-16 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs text-[var(--pl-subtle)]">daily routine</p>
            <h1 className="font-serif text-[clamp(2.25rem,3.6vw,3.2rem)] text-[var(--pl-ink)] leading-tight">
              keep your listening rituals softly synced.
            </h1>
          </div>
          {activeTheme.imageUrl && (
            <div className="playlist-theme-banner relative w-full sm:w-44 aspect-[4/3] sm:aspect-square shrink-0 overflow-hidden border border-[var(--pl-border)] bg-[var(--pl-surface)]">
              <img
                src={activeTheme.imageUrl}
                alt={`${activeTheme.label} mood cover`}
                className={`w-full h-full object-cover ${
                  activeTheme.id === 'classic'
                    ? 'object-[50%_38%]'
                    : activeTheme.id === 'blush'
                      ? 'object-[50%_28%]'
                      : activeTheme.id === 'cloud'
                        ? 'object-[50%_42%]'
                        : activeTheme.id === 'olive'
                          ? 'object-[50%_35%]'
                          : 'object-[50%_32%]'
                }`}
              />
            </div>
          )}
        </div>

        <ThemePicker activeTheme={playlistTheme} onSelectTheme={onChangePlaylistTheme} />

        <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-12 max-w-2xl mx-auto text-center space-y-5 transition-colors">
          <p className="text-xs text-[var(--pl-subtle)]">daily routine</p>
          <h2 className="font-serif text-4xl text-[var(--pl-ink)]">
            sign in to save your playlists.
          </h2>
          <p className="text-sm text-[var(--pl-muted)] leading-relaxed max-w-md mx-auto">
            sign in with google to choose your daily subliminals, check off daily loops, track how
            many times you&rsquo;ve listened, and organize playlists across devices.
          </p>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-6 py-3 text-sm font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] transition-colors cursor-pointer"
          >
            sign in with google
          </button>
        </div>
      </div>
    );
  }

  async function handleCreatePlaylist(event: React.FormEvent) {
    event.preventDefault();
    if (!newPlaylistName.trim() || creating) return;
    setCreating(true);
    try {
      await onCreatePlaylist(
        newPlaylistName.trim().slice(0, FIELD_LIMITS.playlistName),
        newPlaylistDesc.trim().slice(0, FIELD_LIMITS.playlistDescription),
      );
      setNewPlaylistName('');
      setNewPlaylistDesc('');
    } finally {
      setCreating(false);
    }
  }

  async function handleIntentionSave(event: React.FormEvent) {
    event.preventDefault();
    await onSaveIntentionToday(intentionDraft.trim().slice(0, FIELD_LIMITS.intention));
  }

  return (
    <div className="max-w-6xl mx-auto px-6 pt-12 pb-20 space-y-16">
      {/* Header + Theme selector + Ambient Aesthetic Photo */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="space-y-6 flex-1 min-w-0">
          <div className="space-y-2">
            <p className="text-xs text-[var(--pl-subtle)]">daily routine</p>
            <h1 className="font-serif text-[clamp(2.25rem,3.6vw,3.2rem)] text-[var(--pl-ink)] leading-tight">
              consistency builds lasting results.
            </h1>
          </div>

          <ThemePicker activeTheme={playlistTheme} onSelectTheme={onChangePlaylistTheme} />
        </div>

        {activeTheme.imageUrl && (
          <div className="playlist-theme-banner relative w-full sm:w-56 md:w-52 lg:w-60 aspect-[4/3] sm:aspect-square shrink-0 overflow-hidden border border-[var(--pl-border)] bg-[var(--pl-surface)]">
            <img
              src={activeTheme.imageUrl}
              alt={`${activeTheme.label} aesthetic cover`}
              className={`w-full h-full object-cover ${
                activeTheme.id === 'classic'
                  ? 'object-[50%_38%]'
                  : activeTheme.id === 'blush'
                    ? 'object-[50%_28%]'
                    : activeTheme.id === 'cloud'
                      ? 'object-[50%_42%]'
                      : activeTheme.id === 'olive'
                        ? 'object-[50%_35%]'
                        : 'object-[50%_32%]'
              }`}
            />
          </div>
        )}
      </div>

      {/* Routine summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-7 border-t border-b border-[var(--pl-border)]">
        <div>
          <p className="text-xs text-[var(--pl-subtle)]">current streak</p>
          <p className="font-serif text-3xl text-[var(--pl-ink)] tabular-nums mt-1">
            {streakDays} {streakDays === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--pl-subtle)]">listened today</p>
          <p className="font-serif text-3xl text-[var(--pl-ink)] tabular-nums mt-1">
            {completedDailyCount} / {dailyTracks.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--pl-subtle)]">total tracked listens</p>
          <p className="font-serif text-3xl text-[var(--pl-ink)] tabular-nums mt-1">
            {totalListens}
          </p>
        </div>
        <div className="flex flex-col justify-between items-start">
          <p className="text-xs text-[var(--pl-subtle)]">daily hydration</p>
          <button
            type="button"
            onClick={() => void onToggleHydratedToday()}
            className={`mt-1.5 px-3.5 py-2 text-xs inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
              todayLog?.hydrated
                ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                : 'bg-[var(--pl-surface)] border-[var(--pl-border-strong)] text-[var(--pl-ink)] hover:border-[var(--pl-ink)]'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span>{todayLog?.hydrated ? 'hydrated today' : 'mark hydrated'}</span>
          </button>
        </div>
      </div>

      {/* Listening Calendar (cross off days listened) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-3xl text-[var(--pl-ink)]">listening calendar</h2>
            <p className="text-xs text-[var(--pl-muted)] tabular-nums">
              {monthListenedCount} {monthListenedCount === 1 ? 'day' : 'days'} crossed off in{' '}
              {calendarMonthLabel} · {totalListenedDays} total{' '}
              {totalListenedDays === 1 ? 'day' : 'days'} listened
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={togglingDateKey === todayKey}
              onClick={() => void handleCalendarToggle(todayKey)}
              className={`px-3.5 py-2 text-xs border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                isTodayCrossedOff
                  ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                  : 'bg-[var(--pl-surface)] border-[var(--pl-ink)] text-[var(--pl-ink)] hover:bg-[var(--pl-soft)]'
              }`}
            >
              {isTodayCrossedOff ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
              <span>{isTodayCrossedOff ? 'today crossed off' : 'cross off today'}</span>
            </button>

            <div className="inline-flex items-center border border-[var(--pl-border)] bg-[var(--pl-surface)]">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                aria-label="previous month"
                className="p-2 text-[var(--pl-muted)] hover:text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 text-xs text-[var(--pl-ink)] min-w-[126px] text-center whitespace-nowrap">
                {calendarMonthLabel}
              </span>
              <button
                type="button"
                disabled={isViewingCurrentMonth}
                onClick={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                aria-label="next month"
                className="p-2 text-[var(--pl-muted)] hover:text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={() => setCalendarMonth(currentMonthStart)}
                className="text-xs text-[var(--pl-muted)] underline underline-offset-4 hover:text-[var(--pl-ink)] cursor-pointer whitespace-nowrap"
              >
                current month
              </button>
            )}
          </div>
        </div>

        <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-4 sm:p-5 space-y-3 transition-colors">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((label) => (
              <span key={label} className="text-[11px] text-[var(--pl-subtle)] py-1">
                {label}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-[48px] sm:min-h-[58px]" />;
              }
              const log = routineLogByDate.get(cell.dateKey);
              const isCrossed = Boolean(log && isRoutineDayListened(log));
              const isHydrated = Boolean(log?.hydrated);
              const isToday = cell.dateKey === todayKey;
              const isFuture = cell.dateKey > todayKey;
              const isBusy = togglingDateKey === cell.dateKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={isFuture || isBusy}
                  aria-pressed={isCrossed}
                  aria-label={`${formatReadableDate(cell.dateKey)}${isCrossed ? ', listened — click to uncross' : isFuture ? ', future date' : ', click to cross off'}`}
                  onClick={() => void handleCalendarToggle(cell.dateKey)}
                  className={`relative min-h-[48px] sm:min-h-[58px] p-1.5 sm:p-2 border transition-colors flex flex-col items-start justify-between text-left tabular-nums ${
                    isFuture
                      ? 'bg-[var(--pl-bg)] border-[var(--pl-soft)] text-[var(--pl-faint)] cursor-not-allowed'
                      : isCrossed
                        ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] cursor-pointer'
                        : isToday
                          ? 'bg-[var(--pl-surface)] border-[var(--pl-ink)] text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] cursor-pointer'
                          : 'bg-[var(--pl-surface)] border-[var(--pl-border)] text-[var(--pl-ink)] hover:border-[var(--pl-ink)] cursor-pointer'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span className="text-xs font-medium leading-none">{cell.day}</span>
                    {isHydrated && (
                      <Droplets
                        className={`w-2.5 h-2.5 shrink-0 ${
                          isCrossed ? 'opacity-75' : 'text-[var(--pl-subtle)]'
                        }`}
                      />
                    )}
                  </div>

                  {isCrossed && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 40"
                      className="pointer-events-none absolute inset-1 w-[calc(100%-0.5rem)] h-[calc(100%-0.5rem)]"
                      preserveAspectRatio="none"
                    >
                      <line
                        x1="4"
                        y1="36"
                        x2="36"
                        y2="4"
                        stroke="var(--pl-cross)"
                        strokeWidth="1.75"
                      />
                      <line
                        x1="4"
                        y1="4"
                        x2="36"
                        y2="36"
                        stroke="var(--pl-cross)"
                        strokeWidth="1.75"
                      />
                    </svg>
                  )}

                  <span
                    className={`text-[10px] leading-none relative z-10 ${
                      isCrossed
                        ? 'opacity-80'
                        : isToday
                          ? 'text-[var(--pl-ink)]'
                          : 'text-transparent'
                    }`}
                  >
                    {isCrossed ? 'listened' : isToday ? 'today' : '.'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--pl-subtle)] pt-2 border-t border-[var(--pl-soft)]">
            tap any day up to today to cross it off manually, or play/check off a subliminal to
            cross off today automatically.
          </p>
        </div>
      </section>

      {/* Today's routine checklist + intention */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl text-[var(--pl-ink)]">today’s intention</h2>
            <p className="text-xs text-[var(--pl-subtle)]">{formatReadableDate(todayKey)}</p>
          </div>
          <form
            onSubmit={handleIntentionSave}
            className="space-y-3 bg-[var(--pl-surface)] border border-[var(--pl-border)] p-5 transition-colors"
          >
            <textarea
              value={intentionDraft}
              onChange={(event) => setIntentionDraft(event.target.value)}
              maxLength={FIELD_LIMITS.intention}
              rows={3}
              placeholder="e.g. i let go of rushing and trust everything unfolds sweetly today."
              className="w-full text-sm text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] bg-transparent outline-none resize-none"
            />
            <div className="flex items-center justify-between pt-3 border-t border-[var(--pl-soft)]">
              <span className="text-[11px] text-[var(--pl-faint)] tabular-nums">
                {intentionDraft.length} / {FIELD_LIMITS.intention}
              </span>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] transition-colors cursor-pointer"
              >
                save intention
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-serif text-2xl text-[var(--pl-ink)]">daily check-in</h2>
            <div className="flex items-center gap-4">
              {dailyTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenDailyQueue(0)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>play all</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setChoosingDaily((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--pl-ink)] underline underline-offset-4 hover:opacity-70 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>
                  {choosingDaily
                    ? 'done choosing'
                    : dailyTracks.length > 0
                      ? 'edit daily subliminals'
                      : 'choose daily subliminals'}
                </span>
              </button>
            </div>
          </div>

          {choosingDaily && (
            <div className="bg-[var(--pl-soft)] border border-[var(--pl-ink)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[var(--pl-ink)]">
                  pick the subliminals you want to listen to every day
                </p>
                <div className="flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => void onSetDailySubliminals(subliminals.map((s) => s.id))}
                    className="text-[var(--pl-muted)] underline underline-offset-4 hover:text-[var(--pl-ink)] cursor-pointer"
                  >
                    select all
                  </button>
                  {dailySubliminalIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void onSetDailySubliminals([])}
                      className="text-[var(--pl-muted)] underline underline-offset-4 hover:text-[var(--pl-ink)] cursor-pointer"
                    >
                      clear
                    </button>
                  )}
                </div>
              </div>
              <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] divide-y divide-[var(--pl-soft)]">
                {subliminals.map((track) => {
                  const selected = dailySubliminalIds.includes(track.id);
                  return (
                    <button
                      key={`pick-${track.id}`}
                      type="button"
                      onClick={() => void onToggleDailySubliminal(track.id)}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--pl-bg)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-4 h-4 shrink-0 flex items-center justify-center border ${
                            selected
                              ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                              : 'border-[var(--pl-border-strong)] bg-[var(--pl-surface)]'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className="text-xs text-[var(--pl-ink)] truncate">{track.title}</span>
                      </div>
                      <span className="text-[11px] text-[var(--pl-subtle)] shrink-0">
                        {selected ? 'in daily list' : track.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {dailyTracks.length === 0 ? (
            <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-8 text-center space-y-3 transition-colors">
              <p className="font-serif italic text-2xl text-[var(--pl-ink)]">
                no daily subliminals chosen yet
              </p>
              <p className="text-xs text-[var(--pl-subtle)] max-w-sm mx-auto leading-relaxed">
                choose the specific subliminals you plan to listen to each day instead of stacking
                the whole library.
              </p>
              {!choosingDaily && (
                <button
                  type="button"
                  onClick={() => setChoosingDaily(true)}
                  className="px-4 py-2 text-xs bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] transition-colors cursor-pointer"
                >
                  choose daily subliminals
                </button>
              )}
            </div>
          ) : (
            <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] divide-y divide-[var(--pl-soft)] transition-colors">
              {dailyTracks.map((track, idx) => {
                const checked = todayLog?.completedIds.includes(track.id) || false;
                const trackListens = listenCounts[track.id] || 0;
                return (
                  <div
                    key={track.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleCompletedToday(track.id)}
                      className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer group"
                    >
                      <span
                        className={`w-5 h-5 shrink-0 flex items-center justify-center border transition-colors ${
                          checked
                            ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                            : 'border-[var(--pl-border-strong)] bg-[var(--pl-surface)] group-hover:border-[var(--pl-ink)]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm truncate ${
                            checked ? 'text-[var(--pl-subtle)] line-through' : 'text-[var(--pl-ink)]'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs text-[var(--pl-faint)] tabular-nums">
                          {track.category} · {track.durationLabel} · {trackListens}{' '}
                          {trackListens === 1 ? 'listen' : 'listens'}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDailyQueue(idx)}
                      aria-label={`play ${track.title}`}
                      className="p-2 text-[var(--pl-muted)] hover:text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Automatic listen tracker */}
      <section className="pt-14 border-t border-[var(--pl-border)] space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-3xl text-[var(--pl-ink)]">listen tracker</h2>
          <p className="text-sm text-[var(--pl-muted)]">
            automatically tracks how many times you&rsquo;ve listened whenever you play a subliminal
            on this page or check it off for the day.
          </p>
        </div>

        <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] divide-y divide-[var(--pl-soft)] transition-colors">
          {trackedSubliminals.map((track) => {
            const count = listenCounts[track.id] || 0;
            return (
              <div
                key={`tracker-${track.id}`}
                className="px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => handlePlayTrack(track)}
                  className="text-left min-w-0 flex-1 group cursor-pointer"
                >
                  <p className="text-sm text-[var(--pl-ink)] group-hover:opacity-70 transition-opacity truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[var(--pl-faint)] tabular-nums">
                    {track.category} · {track.durationLabel}
                  </p>
                </button>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-sm font-serif text-[var(--pl-ink)] tabular-nums">
                    {count} {count === 1 ? 'listen' : 'listens'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlayTrack(track)}
                    aria-label={`play and log ${track.title}`}
                    className="p-2 text-[var(--pl-muted)] hover:text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom playlists */}
      <section className="pt-14 border-t border-[var(--pl-border)] space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-3xl text-[var(--pl-ink)]">curated playlists</h2>
            <p className="text-sm text-[var(--pl-muted)]">
              group tracks for morning getting-ready, quiet study, or overnight sleep loops.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setYoutubeModalPlaylistId(null);
              setYoutubeModalOpen(true);
            }}
            className="px-4 py-2 text-xs font-medium bg-[var(--pl-surface)] border border-[var(--pl-ink)] text-[var(--pl-ink)] hover:bg-[var(--pl-accent)] hover:border-[var(--pl-accent)] hover:text-[var(--pl-accent-ink)] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap self-start md:self-auto cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>add from youtube link</span>
          </button>
        </div>

        <form
          onSubmit={handleCreatePlaylist}
          className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end transition-colors"
        >
          <label className="md:col-span-4 space-y-1 block">
            <span className="text-xs text-[var(--pl-muted)]">playlist name</span>
            <input
              type="text"
              value={newPlaylistName}
              onChange={(event) => setNewPlaylistName(event.target.value)}
              maxLength={FIELD_LIMITS.playlistName}
              placeholder="e.g. overnight soft loop"
              required
              className="w-full px-3 py-2 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
            />
          </label>
          <label className="md:col-span-6 space-y-1 block">
            <span className="text-xs text-[var(--pl-muted)]">short note (optional)</span>
            <input
              type="text"
              value={newPlaylistDesc}
              onChange={(event) => setNewPlaylistDesc(event.target.value)}
              maxLength={FIELD_LIMITS.playlistDescription}
              placeholder="quiet rain tracks for deep sleep..."
              className="w-full px-3 py-2 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
            />
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!newPlaylistName.trim() || creating}
              className="w-full px-4 py-2 text-sm bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>create</span>
            </button>
          </div>
        </form>

        {playlists.length === 0 ? (
          <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-10 text-center space-y-1.5 transition-colors">
            <p className="font-serif italic text-2xl text-[var(--pl-ink)]">no playlists yet</p>
            <p className="text-xs text-[var(--pl-subtle)]">
              create a playlist above or save tracks directly from any subliminal sheet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {playlists.map((pl) => {
              const tracks = pl.subliminalIds
                .map((id) => subliminalMap.get(id))
                .filter((item): item is Subliminal => Boolean(item));
              return (
                <article
                  key={pl.id}
                  className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-6 space-y-4 flex flex-col justify-between transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-serif text-2xl text-[var(--pl-ink)]">{pl.name}</h3>
                        {pl.description && (
                          <p className="text-xs text-[var(--pl-muted)] mt-1">{pl.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeletePlaylist(pl.id)}
                        aria-label={`delete ${pl.name}`}
                        className="p-1.5 text-[var(--pl-subtle)] hover:text-[var(--pl-ink)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {tracks.length === 0 ? (
                      <p className="text-xs text-[var(--pl-faint)] py-4 border-t border-[var(--pl-soft)]">
                        open any subliminal in the library and click “save to playlist”.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--pl-soft)] border-t border-[var(--pl-soft)]">
                        {tracks.map((track, idx) => {
                          const count = listenCounts[track.id] || 0;
                          return (
                            <div
                              key={`${pl.id}-${track.id}`}
                              className="py-2.5 flex items-center justify-between gap-3 group"
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenPlaylistQueue(pl.id, idx)}
                                className="flex items-center gap-2.5 text-left text-sm text-[var(--pl-ink)] hover:opacity-70 transition-opacity truncate flex-1 min-w-0 cursor-pointer"
                              >
                                <span className="w-4 shrink-0 flex items-center justify-center">
                                  <span className="text-[11px] text-[var(--pl-faint)] tabular-nums group-hover:hidden">
                                    {idx + 1}
                                  </span>
                                  <Play className="w-3 h-3 text-[var(--pl-ink)] fill-current hidden group-hover:block" />
                                </span>
                                <span className="truncate">{track.title}</span>
                              </button>
                              <span className="text-xs text-[var(--pl-faint)] tabular-nums shrink-0">
                                {count} {count === 1 ? 'listen' : 'listens'} · {track.durationLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => void onToggleTrackInPlaylist(pl.id, track.id)}
                                aria-label={`remove ${track.title} from ${pl.name}`}
                                className="p-1 text-[var(--pl-faint)] hover:text-[var(--pl-ink)] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--pl-soft)]">
                    <div className="flex items-center gap-3 min-w-0">
                      <p className="text-xs text-[var(--pl-subtle)] tabular-nums shrink-0">
                        {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setYoutubeModalPlaylistId(pl.id);
                          setYoutubeModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[var(--pl-muted)] hover:text-[var(--pl-ink)] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>add url</span>
                      </button>
                    </div>
                    {tracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenPlaylistQueue(pl.id, 0)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>play playlist</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AddCustomYouTubeModal
        isOpen={youtubeModalOpen}
        playlists={playlists}
        initialPlaylistId={youtubeModalPlaylistId}
        onClose={() => setYoutubeModalOpen(false)}
        onAddVideosToPlaylist={onAddCustomYouTubeVideosToPlaylist}
        onCreatePlaylistWithVideos={onCreatePlaylistWithCustomYouTubeVideos}
      />
    </div>
  );
}
