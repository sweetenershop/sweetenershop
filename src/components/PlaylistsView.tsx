import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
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
  type Playlist,
  type RoutineLog,
  type Subliminal,
} from '../types';

interface PlaylistsViewProps {
  isSignedIn: boolean;
  subliminals: Subliminal[];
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

export function PlaylistsView({
  isSignedIn,
  subliminals,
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
  onToggleCompletedToday,
  onToggleCalendarDay,
  onToggleHydratedToday,
  onSaveIntentionToday,
  onOpenPlaylistQueue,
}: PlaylistsViewProps) {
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
    return map;
  }, [subliminals]);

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
      <div className="max-w-6xl mx-auto px-6 pt-16">
        <div className="bg-white border border-[#E8E8EA] p-12 max-w-2xl mx-auto text-center space-y-5">
          <p className="text-xs text-[#71717A]">daily routine</p>
          <h1 className="font-serif text-4xl text-[#1C1C1E]">
            keep your listening rituals softly synced.
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed max-w-md mx-auto">
            sign in with google to choose your daily subliminals, check off daily loops, track how
            many times you&rsquo;ve listened, and organize playlists across devices.
          </p>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-6 py-3 text-sm font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors cursor-pointer"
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
    <div className="max-w-6xl mx-auto px-6 pt-12 space-y-16">
      <div className="space-y-2">
        <p className="text-xs text-[#71717A]">daily routine</p>
        <h1 className="font-serif text-[clamp(2.25rem,3.6vw,3.2rem)] text-[#1C1C1E] leading-tight">
          consistency builds lasting results.
        </h1>
      </div>

      {/* Routine summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-7 border-t border-b border-[#E8E8EA]">
        <div>
          <p className="text-xs text-[#71717A]">current streak</p>
          <p className="font-serif text-3xl text-[#1C1C1E] tabular-nums mt-1">
            {streakDays} {streakDays === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71717A]">listened today</p>
          <p className="font-serif text-3xl text-[#1C1C1E] tabular-nums mt-1">
            {completedDailyCount} / {dailyTracks.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71717A]">total tracked listens</p>
          <p className="font-serif text-3xl text-[#1C1C1E] tabular-nums mt-1">{totalListens}</p>
        </div>
        <div className="flex flex-col justify-between items-start">
          <p className="text-xs text-[#71717A]">daily hydration</p>
          <button
            type="button"
            onClick={() => void onToggleHydratedToday()}
            className={`mt-1.5 px-3.5 py-2 text-xs inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
              todayLog?.hydrated
                ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                : 'bg-white border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E]'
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
            <h2 className="font-serif text-3xl text-[#1C1C1E]">listening calendar</h2>
            <p className="text-xs text-[#52525B] tabular-nums">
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
                  ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                  : 'bg-white border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3]'
              }`}
            >
              {isTodayCrossedOff ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
              <span>{isTodayCrossedOff ? 'today crossed off' : 'cross off today'}</span>
            </button>

            <div className="inline-flex items-center border border-[#E8E8EA] bg-white">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                aria-label="previous month"
                className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 text-xs text-[#1C1C1E] min-w-[126px] text-center whitespace-nowrap">
                {calendarMonthLabel}
              </span>
              <button
                type="button"
                disabled={isViewingCurrentMonth}
                onClick={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                aria-label="next month"
                className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={() => setCalendarMonth(currentMonthStart)}
                className="text-xs text-[#52525B] underline underline-offset-4 hover:text-[#1C1C1E] cursor-pointer whitespace-nowrap"
              >
                current month
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E8E8EA] p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((label) => (
              <span key={label} className="text-[11px] text-[#71717A] py-1">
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
                      ? 'bg-[#FAFAFA] border-[#F2F2F3] text-[#D4D4D8] cursor-not-allowed'
                      : isCrossed
                        ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer'
                        : isToday
                          ? 'bg-white border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3] cursor-pointer'
                          : 'bg-white border-[#E8E8EA] text-[#1C1C1E] hover:border-[#1C1C1E] cursor-pointer'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span className="text-xs font-medium leading-none">{cell.day}</span>
                    {isHydrated && (
                      <Droplets
                        className={`w-2.5 h-2.5 shrink-0 ${
                          isCrossed ? 'text-[#FAFAFA]/75' : 'text-[#71717A]'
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
                        stroke="rgba(250,250,250,0.42)"
                        strokeWidth="1.75"
                      />
                      <line
                        x1="4"
                        y1="4"
                        x2="36"
                        y2="36"
                        stroke="rgba(250,250,250,0.42)"
                        strokeWidth="1.75"
                      />
                    </svg>
                  )}

                  <span
                    className={`text-[10px] leading-none relative z-10 ${
                      isCrossed
                        ? 'text-[#FAFAFA]/80'
                        : isToday
                          ? 'text-[#1C1C1E]'
                          : 'text-transparent'
                    }`}
                  >
                    {isCrossed ? 'listened' : isToday ? 'today' : '.'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[#71717A] pt-2 border-t border-[#F2F2F3]">
            tap any day up to today to cross it off manually, or play/check off a subliminal to
            cross off today automatically.
          </p>
        </div>
      </section>

      {/* Today's routine checklist + intention */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl text-[#1C1C1E]">today’s intention</h2>
            <p className="text-xs text-[#71717A]">{formatReadableDate(todayKey)}</p>
          </div>
          <form onSubmit={handleIntentionSave} className="space-y-3 bg-white border border-[#E8E8EA] p-5">
            <textarea
              value={intentionDraft}
              onChange={(event) => setIntentionDraft(event.target.value)}
              maxLength={FIELD_LIMITS.intention}
              rows={3}
              placeholder="e.g. i let go of rushing and trust everything unfolds sweetly today."
              className="w-full text-sm text-[#1C1C1E] placeholder:text-[#A1A1AA] bg-transparent outline-none resize-none"
            />
            <div className="flex items-center justify-between pt-3 border-t border-[#F2F2F3]">
              <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                {intentionDraft.length} / {FIELD_LIMITS.intention}
              </span>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
              >
                save intention
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-serif text-2xl text-[#1C1C1E]">daily check-in</h2>
            <div className="flex items-center gap-4">
              {dailyTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenDailyQueue(0)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>play all</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setChoosingDaily((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 cursor-pointer"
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
            <div className="bg-[#F2F2F3] border border-[#1C1C1E] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#1C1C1E]">
                  pick the subliminals you want to listen to every day
                </p>
                <div className="flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => void onSetDailySubliminals(subliminals.map((s) => s.id))}
                    className="text-[#52525B] underline underline-offset-4 hover:text-[#1C1C1E] cursor-pointer"
                  >
                    select all
                  </button>
                  {dailySubliminalIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void onSetDailySubliminals([])}
                      className="text-[#52525B] underline underline-offset-4 hover:text-[#1C1C1E] cursor-pointer"
                    >
                      clear
                    </button>
                  )}
                </div>
              </div>
              <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
                {subliminals.map((track) => {
                  const selected = dailySubliminalIds.includes(track.id);
                  return (
                    <button
                      key={`pick-${track.id}`}
                      type="button"
                      onClick={() => void onToggleDailySubliminal(track.id)}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-4 h-4 shrink-0 flex items-center justify-center border ${
                            selected
                              ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                              : 'border-[#D4D4D8] bg-white'
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className="text-xs text-[#1C1C1E] truncate">{track.title}</span>
                      </div>
                      <span className="text-[11px] text-[#71717A] shrink-0">
                        {selected ? 'in daily list' : track.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {dailyTracks.length === 0 ? (
            <div className="bg-white border border-[#E8E8EA] p-8 text-center space-y-3">
              <p className="font-serif italic text-2xl text-[#1C1C1E]">
                no daily subliminals chosen yet
              </p>
              <p className="text-xs text-[#71717A] max-w-sm mx-auto leading-relaxed">
                choose the specific subliminals you plan to listen to each day instead of stacking
                the whole library.
              </p>
              {!choosingDaily && (
                <button
                  type="button"
                  onClick={() => setChoosingDaily(true)}
                  className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors cursor-pointer"
                >
                  choose daily subliminals
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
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
                            ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                            : 'border-[#D4D4D8] bg-white group-hover:border-[#1C1C1E]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm truncate ${
                            checked ? 'text-[#71717A] line-through' : 'text-[#1C1C1E]'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs text-[#A1A1AA] tabular-nums">
                          {track.category} · {track.durationLabel} · {trackListens}{' '}
                          {trackListens === 1 ? 'listen' : 'listens'}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDailyQueue(idx)}
                      aria-label={`play ${track.title}`}
                      className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors shrink-0 cursor-pointer"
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
      <section className="pt-14 border-t border-[#E8E8EA] space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-3xl text-[#1C1C1E]">listen tracker</h2>
          <p className="text-sm text-[#52525B]">
            automatically tracks how many times you&rsquo;ve listened whenever you play a subliminal
            on this page or check it off for the day.
          </p>
        </div>

        <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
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
                  <p className="text-sm text-[#1C1C1E] group-hover:opacity-70 transition-opacity truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[#A1A1AA] tabular-nums">
                    {track.category} · {track.durationLabel}
                  </p>
                </button>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-sm font-serif text-[#1C1C1E] tabular-nums">
                    {count} {count === 1 ? 'listen' : 'listens'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlayTrack(track)}
                    aria-label={`play and log ${track.title}`}
                    className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors cursor-pointer"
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
      <section className="pt-14 border-t border-[#E8E8EA] space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-serif text-3xl text-[#1C1C1E]">curated playlists</h2>
            <p className="text-sm text-[#52525B]">
              group tracks for morning getting-ready, quiet study, or overnight sleep loops.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreatePlaylist}
          className="bg-white border border-[#E8E8EA] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <label className="md:col-span-4 space-y-1 block">
            <span className="text-xs text-[#52525B]">playlist name</span>
            <input
              type="text"
              value={newPlaylistName}
              onChange={(event) => setNewPlaylistName(event.target.value)}
              maxLength={FIELD_LIMITS.playlistName}
              placeholder="e.g. overnight soft loop"
              required
              className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
            />
          </label>
          <label className="md:col-span-6 space-y-1 block">
            <span className="text-xs text-[#52525B]">short note (optional)</span>
            <input
              type="text"
              value={newPlaylistDesc}
              onChange={(event) => setNewPlaylistDesc(event.target.value)}
              maxLength={FIELD_LIMITS.playlistDescription}
              placeholder="quiet rain tracks for deep sleep..."
              className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
            />
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={!newPlaylistName.trim() || creating}
              className="w-full px-4 py-2 text-sm bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>create</span>
            </button>
          </div>
        </form>

        {playlists.length === 0 ? (
          <div className="bg-white border border-[#E8E8EA] p-10 text-center space-y-1.5">
            <p className="font-serif italic text-2xl text-[#1C1C1E]">no playlists yet</p>
            <p className="text-xs text-[#71717A]">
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
                  className="bg-white border border-[#E8E8EA] p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-serif text-2xl text-[#1C1C1E]">{pl.name}</h3>
                        {pl.description && (
                          <p className="text-xs text-[#52525B] mt-1">{pl.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeletePlaylist(pl.id)}
                        aria-label={`delete ${pl.name}`}
                        className="p-1.5 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {tracks.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] py-4 border-t border-[#F2F2F3]">
                        open any subliminal in the library and click “save to playlist”.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F2F2F3] border-t border-[#F2F2F3]">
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
                                className="flex items-center gap-2.5 text-left text-sm text-[#1C1C1E] hover:opacity-70 transition-opacity truncate flex-1 min-w-0 cursor-pointer"
                              >
                                <span className="w-4 shrink-0 flex items-center justify-center">
                                  <span className="text-[11px] text-[#A1A1AA] tabular-nums group-hover:hidden">
                                    {idx + 1}
                                  </span>
                                  <Play className="w-3 h-3 text-[#1C1C1E] fill-current hidden group-hover:block" />
                                </span>
                                <span className="truncate">{track.title}</span>
                              </button>
                              <span className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
                                {count} {count === 1 ? 'listen' : 'listens'} · {track.durationLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => void onToggleTrackInPlaylist(pl.id, track.id)}
                                aria-label={`remove ${track.title} from ${pl.name}`}
                                className="p-1 text-[#A1A1AA] hover:text-[#1C1C1E] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F2F2F3]">
                    <p className="text-xs text-[#71717A] tabular-nums">
                      {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                    </p>
                    {tracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenPlaylistQueue(pl.id, 0)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors whitespace-nowrap cursor-pointer"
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
    </div>
  );
}
