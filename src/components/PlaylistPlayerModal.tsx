import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  GripHorizontal,
  Info,
  ListMusic,
  Maximize2,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  extractYouTubeId,
  YOUTUBE_CHANNEL_URL,
  type Subliminal,
} from '../types';

export interface ActivePlaylistQueue {
  id: string;
  name: string;
  description?: string;
  tracks: Subliminal[];
  initialIndex: number;
  isCustomPlaylist: boolean;
}

interface PlaylistPlayerModalProps {
  queue: ActivePlaylistQueue | null;
  minimized: boolean;
  onMinimizedChange: (minimized: boolean) => void;
  onClose: () => void;
  completedTodayIds: string[];
  listenCounts: Record<string, number>;
  onRecordListen: (subliminalId: string) => Promise<void>;
  onToggleCompletedToday: (subliminalId: string) => Promise<void>;
  onOpenSheet: (track: Subliminal) => void;
  onRemoveTrack?: (playlistId: string, subliminalId: string) => Promise<void>;
}

type RepeatMode = 'off' | 'all' | 'one';

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    config: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: (() => void) | undefined;
  }
}

function getValidYouTubeId(track: Subliminal): string {
  if (/^[a-zA-Z0-9_-]{11}$/.test(track.youtubeId)) {
    return track.youtubeId;
  }
  const extracted = extractYouTubeId(track.youtubeUrl || '');
  return /^[a-zA-Z0-9_-]{11}$/.test(extracted) ? extracted : '';
}

function getTrackThumbnail(track: Subliminal, videoId: string): string {
  if (track.thumbnailUrl && /^https:\/\//i.test(track.thumbnailUrl)) {
    return track.thumbnailUrl;
  }
  if (videoId) {
    return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  }
  return '';
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error('YouTube IFrame API timed out'));
    }, 8000);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeoutId);
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube API failed to initialize'));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        ytApiPromise = null;
        reject(new Error('Could not load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export function PlaylistPlayerModal({
  queue,
  minimized,
  onMinimizedChange,
  onClose,
  completedTodayIds,
  listenCounts,
  onRecordListen,
  onToggleCompletedToday,
  onOpenSheet,
  onRemoveTrack,
}: PlaylistPlayerModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [shuffle, setShuffle] = useState(false);
  const [playerFallback, setPlayerFallback] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [showPipHint, setShowPipHint] = useState(false);
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const pipCardRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string>('');
  const lastRecordedTrackKeyRef = useRef<string>('');
  const tracksRef = useRef<Subliminal[]>([]);
  const indexRef = useRef(0);
  const repeatRef = useRef<RepeatMode>('all');
  const shuffleRef = useRef(false);

  const tracks = useMemo(() => queue?.tracks || [], [queue?.tracks]);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    indexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    repeatRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  // Reset queue index when a new playlist or starting track is opened
  useEffect(() => {
    if (!queue) {
      lastRecordedTrackKeyRef.current = '';
      loadedVideoIdRef.current = '';
      setShowPipHint(false);
      return;
    }
    const safeIndex = Math.max(0, Math.min(queue.initialIndex, Math.max(0, queue.tracks.length - 1)));
    setCurrentIndex(safeIndex);
    setPlayerFallback(false);
    setStatusMessage('');
  }, [queue?.id, queue?.initialIndex]);

  // Keep index valid if tracks are removed from the queue
  useEffect(() => {
    if (tracks.length === 0) return;
    if (currentIndex >= tracks.length) {
      setCurrentIndex(tracks.length - 1);
    }
  }, [tracks.length, currentIndex]);

  // Keep custom dragged PiP position within viewport after rotation / resize
  useEffect(() => {
    if (!minimized) return;
    function clampOnResize() {
      setPipPos((prev) => {
        if (!prev || !pipCardRef.current) return prev;
        const rect = pipCardRef.current.getBoundingClientRect();
        const pad = 12;
        const maxX = Math.max(pad, window.innerWidth - rect.width - pad);
        const maxY = Math.max(pad, window.innerHeight - rect.height - pad);
        return {
          x: Math.min(Math.max(pad, prev.x), maxX),
          y: Math.min(Math.max(pad, prev.y), maxY),
        };
      });
    }
    window.addEventListener('resize', clampOnResize);
    return () => window.removeEventListener('resize', clampOnResize);
  }, [minimized]);

  const currentTrack = tracks[currentIndex] || null;
  const currentVideoId = currentTrack ? getValidYouTubeId(currentTrack) : '';

  const pickNextIndex = useCallback(
    (fromIndex: number, mode: RepeatMode, isShuffled: boolean, total: number): number | null => {
      if (total <= 0) return null;
      if (mode === 'one') return fromIndex;
      if (isShuffled && total > 1) {
        let next = fromIndex;
        let attempts = 0;
        while (next === fromIndex && attempts < 10) {
          next = Math.floor(Math.random() * total);
          attempts += 1;
        }
        return next;
      }
      if (fromIndex + 1 < total) return fromIndex + 1;
      if (mode === 'all') return 0;
      return null;
    },
    [],
  );

  const handleNext = useCallback(
    (autoAdvance = false) => {
      const list = tracksRef.current;
      if (list.length === 0) return;
      const effectiveMode: RepeatMode = autoAdvance
        ? repeatRef.current
        : repeatRef.current === 'one'
          ? 'all'
          : repeatRef.current;
      const nextIdx = pickNextIndex(indexRef.current, effectiveMode, shuffleRef.current, list.length);
      if (nextIdx === null) {
        setStatusMessage('playlist finished — tap play on any track to listen again.');
        return;
      }
      setStatusMessage('');
      if (nextIdx === indexRef.current && autoAdvance && playerRef.current) {
        const videoId = getValidYouTubeId(list[nextIdx]);
        if (videoId) {
          playerRef.current.loadVideoById(videoId);
        }
      } else {
        setCurrentIndex(nextIdx);
      }
    },
    [pickNextIndex],
  );

  const handlePrev = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    setStatusMessage('');
    if (indexRef.current > 0) {
      setCurrentIndex(indexRef.current - 1);
    } else if (repeatRef.current === 'all') {
      setCurrentIndex(list.length - 1);
    }
  }, []);

  // Automatically record a listen once per queue-track transition
  useEffect(() => {
    if (!queue || !currentTrack) return;
    const key = `${queue.id}:${currentIndex}:${currentTrack.id}`;
    if (lastRecordedTrackKeyRef.current === key) return;
    lastRecordedTrackKeyRef.current = key;
    void onRecordListen(currentTrack.id);
  }, [queue, currentIndex, currentTrack, onRecordListen]);

  // Escape minimizes to PiP when expanded (so video keeps playing) or closes when already minimized
  useEffect(() => {
    if (!queue || minimized) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queue, minimized, onClose]);

  // Initialize / update YouTube IFrame API player for seamless auto-advance
  useEffect(() => {
    if (!queue || !currentVideoId || playerFallback) return;

    let cancelled = false;

    if (playerRef.current) {
      if (loadedVideoIdRef.current !== currentVideoId) {
        loadedVideoIdRef.current = currentVideoId;
        try {
          playerRef.current.loadVideoById(currentVideoId);
        } catch {
          setPlayerFallback(true);
        }
      }
      return;
    }

    const mountNode = playerHostRef.current;
    if (!mountNode) return;

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current) return;
        const inner = document.createElement('div');
        playerHostRef.current.innerHTML = '';
        playerHostRef.current.appendChild(inner);
        loadedVideoIdRef.current = currentVideoId;

        playerRef.current = new YT.Player(inner, {
          videoId: currentVideoId,
          width: '100%',
          height: '100%',
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: (event) => {
              if (!cancelled) {
                try {
                  event.target.playVideo();
                } catch {
                  // Browser autoplay policies may wait for user tap
                }
              }
            },
            onStateChange: (event) => {
              // YT.PlayerState.ENDED === 0
              if (event.data === 0) {
                handleNext(true);
              }
            },
            onError: () => {
              setStatusMessage('this video could not be embedded — skipping to next track.');
              window.setTimeout(() => {
                if (!cancelled && tracksRef.current.length > 1) {
                  handleNext(true);
                }
              }, 1200);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerFallback(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [queue, currentVideoId, playerFallback, handleNext]);

  // Destroy player instance cleanly when modal closes or switches to a track without a video ID
  useEffect(() => {
    if (queue && currentVideoId && !playerFallback) return;
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      loadedVideoIdRef.current = '';
    }
  }, [queue, currentVideoId, playerFallback]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore unmount errors
        }
        playerRef.current = null;
        loadedVideoIdRef.current = '';
      }
    };
  }, []);

  if (!queue) return null;

  const isCompletedToday = currentTrack ? completedTodayIds.includes(currentTrack.id) : false;
  const fallbackEmbedIds = tracks
    .map((t) => getValidYouTubeId(t))
    .filter((id) => Boolean(id) && id !== currentVideoId);
  const fallbackIframeSrc = currentVideoId
    ? `https://www.youtube-nocookie.com/embed/${currentVideoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1${
        fallbackEmbedIds.length > 0 && repeatMode !== 'one'
          ? `&playlist=${fallbackEmbedIds.join(',')}${repeatMode === 'all' ? '&loop=1' : ''}`
          : repeatMode === 'one'
            ? `&playlist=${currentVideoId}&loop=1`
            : ''
      }`
    : '';

  function cycleRepeat() {
    setRepeatMode((prev) => (prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all'));
  }

  function handlePipPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!minimized) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const card = pipCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePipPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId || !pipCardRef.current) return;
    const rect = pipCardRef.current.getBoundingClientRect();
    const pad = 12;
    const nextX = state.originX + (event.clientX - state.startX);
    const nextY = state.originY + (event.clientY - state.startY);
    const maxX = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxY = Math.max(pad, window.innerHeight - rect.height - pad);
    setPipPos({
      x: Math.min(Math.max(pad, nextX), maxX),
      y: Math.min(Math.max(pad, nextY), maxY),
    });
  }

  function handlePipPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStateRef.current?.pointerId === event.pointerId) {
      dragStateRef.current = null;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore capture release error
      }
    }
  }

  const pipStyle =
    minimized && pipPos
      ? { left: `${pipPos.x}px`, top: `${pipPos.y}px`, right: 'auto', bottom: 'auto' }
      : undefined;

  return (
    <div
      className={
        minimized
          ? 'fixed z-[60] right-3 bottom-3 sm:right-5 sm:bottom-5 w-[240px] sm:w-[300px]'
          : 'fixed inset-0 z-50 bg-[#1C1C1E]/60 backdrop-blur-[2px] flex items-center justify-center p-0 sm:p-4 md:p-6'
      }
      style={pipStyle}
      role="dialog"
      aria-modal={!minimized}
      aria-label={minimized ? `mini player: ${queue.name}` : `playing ${queue.name}`}
      onClick={(event) => {
        if (!minimized && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={pipCardRef}
        className={
          minimized
            ? 'bg-[#1C1C1E] border border-[#3F3F46] rounded-sm overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.5)] flex flex-col'
            : 'bg-[#FAFAFA] border border-[#E8E8EA] w-full max-w-6xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.28)]'
        }
      >
        {/* Header: compact touch-draggable handle when minimized, full bar when expanded */}
        {minimized ? (
          <div
            onPointerDown={handlePipPointerDown}
            onPointerMove={handlePipPointerMove}
            onPointerUp={handlePipPointerUp}
            onPointerCancel={handlePipPointerUp}
            className="px-2 py-1.5 bg-[#1C1C1E] border-b border-[#27272A] flex items-center justify-between gap-1.5 select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5 min-w-0 text-[#FAFAFA]">
              <GripHorizontal className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
              <p className="text-[11px] font-medium truncate">
                {currentTrack?.title || queue.name}
              </p>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowPipHint((prev) => !prev)}
                aria-label="picture-in-picture tip"
                title="how to use phone picture-in-picture"
                className={`p-1 transition-colors cursor-pointer ${
                  showPipHint ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                <Info className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPipHint(false);
                  onMinimizedChange(false);
                }}
                aria-label="expand playlist player"
                title="expand player"
                className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="close mini player"
                title="close player"
                className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        ) : (
          <div className="px-5 py-3.5 bg-white border-b border-[#E8E8EA] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <ListMusic className="w-4 h-4 text-[#71717A] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[#71717A] leading-none">now playing playlist</p>
                <h2 className="font-serif text-xl sm:text-2xl text-[#1C1C1E] truncate leading-tight mt-0.5">
                  {queue.name}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onMinimizedChange(true)}
                aria-label="picture in picture mode"
                title="mini floating player (picture-in-picture)"
                className="px-2.5 py-1.5 text-xs border border-[#E8E8EA] bg-white text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">mini player</span>
                <span className="sm:hidden">pip</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="close playlist player"
                className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main YouTube-style split layout (never unmounts video wrapper when toggling PiP) */}
        <div
          className={
            minimized
              ? 'flex flex-col'
              : 'flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden'
          }
        >
          {/* Left / Video column */}
          <div
            className={
              minimized
                ? 'flex flex-col bg-[#1C1C1E]'
                : 'lg:col-span-8 flex flex-col bg-white lg:border-r border-[#E8E8EA] lg:overflow-y-auto'
            }
          >
            {/* Always-mounted 16:9 player slot so video continues seamlessly during PiP toggle */}
            <div className="relative aspect-video w-full bg-[#1C1C1E] overflow-hidden shrink-0">
              {currentVideoId ? (
                playerFallback ? (
                  <iframe
                    key={fallbackIframeSrc}
                    title={currentTrack?.title || queue.name}
                    src={fallbackIframeSrc}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div
                    ref={playerHostRef}
                    className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full"
                  />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 space-y-2 text-[#FAFAFA]">
                  <p className={minimized ? 'font-serif italic text-sm' : 'font-serif italic text-2xl'}>
                    no embedded video linked
                  </p>
                  {!minimized && (
                    <>
                      <p className="text-xs text-[#D4D4D8] max-w-sm">
                        open this track on youtube or skip to the next subliminal in your playlist.
                      </p>
                      <a
                        href={currentTrack?.youtubeUrl || YOUTUBE_CHANNEL_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs bg-[#FAFAFA] text-[#1C1C1E] hover:bg-[#E8E8EA] transition-colors"
                      >
                        <span>watch on youtube</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </div>
              )}
            </div>

            {minimized ? (
              <div className="bg-[#1C1C1E] text-[#FAFAFA] border-t border-[#27272A]">
                {showPipHint && (
                  <p className="px-2.5 py-2 text-[10px] leading-relaxed text-[#D4D4D8] bg-[#27272A] border-b border-[#3F3F46]">
                    drag the top bar to reposition while browsing. for floating video outside your
                    browser on iphone or android, tap fullscreen in the player or{' '}
                    <a
                      href={currentTrack?.youtubeUrl || YOUTUBE_CHANNEL_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 text-[#FAFAFA]"
                    >
                      open on youtube
                    </a>
                    .
                  </p>
                )}
                <div className="px-2 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#A1A1AA] tabular-nums truncate">
                    {currentIndex + 1} / {tracks.length} · {queue.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={tracks.length <= 1 && repeatMode !== 'all'}
                      aria-label="previous track"
                      className="p-1 text-[#FAFAFA] hover:bg-[#27272A] disabled:opacity-35 transition-colors cursor-pointer"
                    >
                      <SkipBack className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNext(false)}
                      disabled={tracks.length <= 1 && repeatMode !== 'all'}
                      aria-label="next track"
                      className="p-1 text-[#FAFAFA] hover:bg-[#27272A] disabled:opacity-35 transition-colors cursor-pointer"
                    >
                      <SkipForward className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              currentTrack && (
                <div className="p-5 sm:p-6 space-y-5">
                  {statusMessage && (
                    <p className="text-xs text-[#52525B] bg-[#F2F2F3] border border-[#E8E8EA] px-3.5 py-2">
                      {statusMessage}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-[#71717A] tabular-nums">
                        track {currentIndex + 1} of {tracks.length} · {currentTrack.category} ·{' '}
                        {currentTrack.durationLabel}
                      </p>
                      <h3 className="font-serif text-2xl text-[#1C1C1E] leading-snug">
                        {currentTrack.title}
                      </h3>
                      {currentTrack.tagline && (
                        <p className="text-xs text-[#52525B] leading-relaxed max-w-2xl">
                          {currentTrack.tagline}
                        </p>
                      )}
                    </div>

                    {/* Transport controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShuffle((prev) => !prev)}
                        aria-label="toggle shuffle"
                        aria-pressed={shuffle}
                        title={shuffle ? 'shuffle on' : 'shuffle off'}
                        className={`p-2 border transition-colors cursor-pointer ${
                          shuffle
                            ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                            : 'bg-white border-[#E8E8EA] text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E]'
                        }`}
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePrev}
                        disabled={tracks.length <= 1 && repeatMode !== 'all'}
                        aria-label="previous track"
                        title="previous track"
                        className="p-2 border border-[#E8E8EA] bg-white text-[#1C1C1E] hover:border-[#1C1C1E] disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNext(false)}
                        disabled={tracks.length <= 1 && repeatMode !== 'all'}
                        aria-label="next track"
                        title="next track"
                        className="p-2 border border-[#E8E8EA] bg-white text-[#1C1C1E] hover:border-[#1C1C1E] disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={cycleRepeat}
                        aria-label={`repeat mode: ${repeatMode}`}
                        title={`repeat: ${repeatMode}`}
                        className={`p-2 border transition-colors cursor-pointer ${
                          repeatMode !== 'off'
                            ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                            : 'bg-white border-[#E8E8EA] text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E]'
                        }`}
                      >
                        {repeatMode === 'one' ? (
                          <Repeat1 className="w-3.5 h-3.5" />
                        ) : (
                          <Repeat className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Secondary actions */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#F2F2F3]">
                    <button
                      type="button"
                      onClick={() => void onToggleCompletedToday(currentTrack.id)}
                      className={`px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        isCompletedToday
                          ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                          : 'bg-white border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isCompletedToday ? 'listened today' : 'mark listened today'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onMinimizedChange(true);
                        onOpenSheet(currentTrack);
                      }}
                      className="px-3.5 py-2 text-xs border border-[#D4D4D8] bg-white text-[#1C1C1E] hover:border-[#1C1C1E] transition-colors cursor-pointer"
                    >
                      view affirmations
                    </button>

                    <span className="text-xs text-[#71717A] tabular-nums ml-1">
                      {listenCounts[currentTrack.id] || 0}{' '}
                      {(listenCounts[currentTrack.id] || 0) === 1 ? 'listen' : 'listens'}
                    </span>

                    <a
                      href={currentTrack.youtubeUrl || YOUTUBE_CHANNEL_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#71717A] hover:text-[#1C1C1E] transition-colors"
                    >
                      <span>open on youtube</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-[11px] text-[#71717A] leading-relaxed">
                    tap <span className="text-[#1C1C1E] font-medium">mini player</span> to keep
                    watching in a draggable corner window while you browse the site. for floating
                    video outside your browser on mobile, tap fullscreen inside the video or open on
                    youtube.
                  </p>
                </div>
              )
            )}
          </div>

          {/* Right: Up-Next Queue Sidebar (hidden while minimized to PiP) */}
          {!minimized && (
            <aside className="lg:col-span-4 flex flex-col bg-[#FAFAFA] min-h-0 lg:max-h-[calc(92vh-65px)]">
              <div className="px-4 py-3 bg-white border-b border-[#E8E8EA] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1C1C1E] truncate">up next</p>
                  <p className="text-[11px] text-[#71717A] tabular-nums">
                    {tracks.length > 0 ? `${currentIndex + 1} / ${tracks.length}` : '0 tracks'}
                    {shuffle ? ' · shuffled' : ''}
                    {repeatMode === 'all'
                      ? ' · looping playlist'
                      : repeatMode === 'one'
                        ? ' · looping track'
                        : ''}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#E8E8EA]/70">
                {tracks.map((track, idx) => {
                  const videoId = getValidYouTubeId(track);
                  const thumb = getTrackThumbnail(track, videoId);
                  const isActive = idx === currentIndex;
                  return (
                    <div
                      key={`${queue.id}-${track.id}-${idx}`}
                      className={`flex items-center gap-2.5 p-3 transition-colors ${
                        isActive ? 'bg-[#1C1C1E] text-[#FAFAFA]' : 'hover:bg-[#F2F2F3] text-[#1C1C1E]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setStatusMessage('');
                          setCurrentIndex(idx);
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`w-4 text-[11px] tabular-nums shrink-0 text-center ${
                            isActive ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                          }`}
                        >
                          {isActive ? <Play className="w-3 h-3 fill-current mx-auto" /> : idx + 1}
                        </span>

                        <div className="w-20 aspect-video bg-[#E8E8EA] shrink-0 overflow-hidden relative">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#2A2A2D] text-[10px] text-[#FAFAFA]/70">
                              audio
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-medium leading-snug line-clamp-2">
                            {track.title}
                          </p>
                          <p
                            className={`text-[11px] tabular-nums truncate ${
                              isActive ? 'text-[#D4D4D8]' : 'text-[#71717A]'
                            }`}
                          >
                            {track.durationLabel} · {track.category}
                          </p>
                        </div>
                      </button>

                      {queue.isCustomPlaylist && onRemoveTrack && (
                        <button
                          type="button"
                          onClick={() => void onRemoveTrack(queue.id, track.id)}
                          aria-label={`remove ${track.title} from ${queue.name}`}
                          className={`p-1 shrink-0 transition-colors cursor-pointer ${
                            isActive
                              ? 'text-[#D4D4D8] hover:text-[#FAFAFA]'
                              : 'text-[#A1A1AA] hover:text-[#1C1C1E]'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
