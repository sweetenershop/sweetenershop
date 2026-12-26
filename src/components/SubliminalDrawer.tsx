import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  ListPlus,
  Plus,
  Settings2,
  X,
} from 'lucide-react';
import {
  ARE_OVER_HAVE_PHILOSOPHY,
  BOOSTER_PRACTICES,
  DEFAULT_FORMULA_NOTE,
  FALLBACK_ARTWORK_BY_ID,
  LISTENING_TIPS,
  MEDICAL_DISCLAIMER,
} from '../lib/seedData';
import {
  YOUTUBE_CHANNEL_URL,
  type Playlist,
  type Subliminal,
} from '../types';
import {
  hasCompletedRealPlay,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '../lib/youtubePlayer';
import { FeatherImage } from './FeatherImage';

interface SubliminalDrawerProps {
  subliminal: Subliminal | null;
  onClose: () => void;
  playlists: Playlist[];
  completedTodayIds: string[];
  isSignedIn: boolean;
  isAdmin: boolean;
  onRequireSignIn: () => void;
  onToggleTrackInPlaylist: (playlistId: string, subliminalId: string) => Promise<void>;
  onCreateQuickPlaylist: (name: string, subliminalId: string) => Promise<void>;
  onToggleCompletedToday: (subliminalId: string) => Promise<void>;
  onRecordListen?: (subliminalId: string) => Promise<void>;
  onCopySuccess: () => void;
  onEditInStudio?: (subliminal: Subliminal) => void;
}

type DrawerTab = 'benefits' | 'affirmations' | 'notes';

export function SubliminalDrawer({
  subliminal,
  onClose,
  playlists,
  completedTodayIds,
  isSignedIn,
  isAdmin,
  onRequireSignIn,
  onToggleTrackInPlaylist,
  onCreateQuickPlaylist,
  onToggleCompletedToday,
  onRecordListen,
  onCopySuccess,
  onEditInStudio,
}: SubliminalDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('benefits');
  const [playlistMenuOpen, setPlaylistMenuOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playerFallback, setPlayerFallback] = useState(false);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const playStartedAtRef = useRef<number | null>(null);
  const accumulatedPlayMsRef = useRef(0);
  const onRecordListenRef = useRef(onRecordListen);
  onRecordListenRef.current = onRecordListen;
  const isSignedInRef = useRef(isSignedIn);
  isSignedInRef.current = isSignedIn;

  const hasValidEmbed = Boolean(subliminal && /^[a-zA-Z0-9_-]{11}$/.test(subliminal.youtubeId));

  useEffect(() => {
    setActiveTab('benefits');
    setPlaylistMenuOpen(false);
    setNewPlaylistName('');
    setCopied(false);
    setPlayerFallback(false);
    playStartedAtRef.current = null;
    accumulatedPlayMsRef.current = 0;
  }, [subliminal?.id]);

  useEffect(() => {
    if (!subliminal) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [subliminal, onClose]);

  useEffect(() => {
    if (!subliminal || !hasValidEmbed || playerFallback) return;

    const trackId = subliminal.id;
    const videoId = subliminal.youtubeId;
    const mountNode = playerHostRef.current;
    if (!mountNode) return;

    let cancelled = false;
    playStartedAtRef.current = null;
    accumulatedPlayMsRef.current = 0;

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current) return;
        const inner = document.createElement('div');
        playerHostRef.current.innerHTML = '';
        playerHostRef.current.appendChild(inner);

        playerRef.current = new YT.Player(inner, {
          videoId,
          width: '100%',
          height: '100%',
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onStateChange: (event) => {
              // YT.PlayerState: ENDED = 0, PLAYING = 1
              if (event.data === 1) {
                if (playStartedAtRef.current === null) {
                  playStartedAtRef.current = Date.now();
                }
              } else {
                if (playStartedAtRef.current !== null) {
                  accumulatedPlayMsRef.current += Math.max(0, Date.now() - playStartedAtRef.current);
                  playStartedAtRef.current = null;
                }
                if (event.data === 0) {
                  const playedMs = accumulatedPlayMsRef.current;
                  accumulatedPlayMsRef.current = 0;
                  const durationSeconds =
                    typeof event.target?.getDuration === 'function'
                      ? event.target.getDuration()
                      : 0;
                  if (
                    isSignedInRef.current &&
                    onRecordListenRef.current &&
                    hasCompletedRealPlay(playedMs, durationSeconds)
                  ) {
                    void onRecordListenRef.current(trackId);
                  }
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setPlayerFallback(true);
              }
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
      playStartedAtRef.current = null;
      accumulatedPlayMsRef.current = 0;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore teardown errors
        }
        playerRef.current = null;
      }
    };
  }, [subliminal?.id, subliminal?.youtubeId, hasValidEmbed, playerFallback]);

  if (!subliminal) return null;

  const isCompletedToday = completedTodayIds.includes(subliminal.id);

  async function handleCopyAffirmations() {
    if (!subliminal) return;
    const text = `${subliminal.title} — sweetener affirmations\n\n${subliminal.affirmations
      .map((line, i) => `${i + 1}. ${line}`)
      .join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopySuccess();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleQuickCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!subliminal || !newPlaylistName.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateQuickPlaylist(newPlaylistName.trim(), subliminal.id);
      setNewPlaylistName('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1C1E]/35 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={subliminal.title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAFAFA] w-full max-w-2xl h-full overflow-y-auto border-l border-[#E8E8EA] flex flex-col">
        {/* Sticky top header */}
        <div className="sticky top-0 z-10 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-[#E8E8EA] px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#71717A]">
              <span>{subliminal.category}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{subliminal.durationLabel}</span>
            </div>
            <h2 className="font-serif text-2xl leading-tight text-[#1C1C1E] truncate mt-0.5">
              {subliminal.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && onEditInStudio && !subliminal.id.startsWith('yt-') && (
              <button
                type="button"
                onClick={() => onEditInStudio(subliminal)}
                className="px-3 py-1.5 text-xs text-[#52525B] border border-[#D4D4D8] bg-white hover:border-[#1C1C1E] hover:text-[#1C1C1E] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="close player"
              className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Media player */}
        <div className="bg-white border-b border-[#E8E8EA] p-6">
          {hasValidEmbed ? (
            <div className="aspect-video w-full bg-[#F2F2F3] overflow-hidden border border-[#E8E8EA]">
              {playerFallback ? (
                <iframe
                  title={subliminal.title}
                  src={`https://www.youtube-nocookie.com/embed/${subliminal.youtubeId}?rel=0&modestbranding=1`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                />
              ) : (
                <div
                  ref={playerHostRef}
                  className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full"
                />
              )}
            </div>
          ) : (
            <div className="relative border border-[#E8E8EA] bg-white">
              <FeatherImage
                src={subliminal.thumbnailUrl}
                fallbackSrc={FALLBACK_ARTWORK_BY_ID[subliminal.id]}
                alt={subliminal.title}
                aspectClass="aspect-video"
                feathered={!subliminal.thumbnailUrl.includes('i.ytimg.com')}
                tinted={false}
              />
              <div className="px-5 py-4 border-t border-[#F2F2F3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#52525B] leading-relaxed">
                  {isAdmin
                    ? 'paste the exact youtube url in creator studio to activate the live embedded player.'
                    : 'open directly on @sweetenershops while the creator links the embedded video stream.'}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {isAdmin && onEditInStudio ? (
                    <button
                      type="button"
                      onClick={() => onEditInStudio(subliminal)}
                      className="px-3.5 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      link youtube url
                    </button>
                  ) : null}
                  <a
                    href={subliminal.youtubeUrl || YOUTUBE_CHANNEL_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] transition-colors whitespace-nowrap"
                  >
                    <span>watch on youtube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Action bar */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireSignIn();
                  return;
                }
                void onToggleCompletedToday(subliminal.id);
              }}
              className={`px-4 py-2 text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                isCompletedToday
                  ? 'bg-[#1C1C1E] text-[#FAFAFA]'
                  : 'bg-white border border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isCompletedToday ? 'listened today' : 'mark listened today'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isSignedIn) {
                  onRequireSignIn();
                  return;
                }
                setPlaylistMenuOpen((prev) => !prev);
              }}
              className="px-4 py-2 text-xs font-medium border border-[#D4D4D8] bg-white text-[#1C1C1E] hover:border-[#1C1C1E] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ListPlus className="w-3.5 h-3.5" />
              <span>save to playlist</span>
            </button>

            <a
              href={subliminal.youtubeUrl || YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#71717A] hover:text-[#1C1C1E] transition-colors whitespace-nowrap"
            >
              <span>open on youtube</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {playlistMenuOpen && (
            <div className="mt-4 p-4 bg-[#FAFAFA] border border-[#E8E8EA] space-y-3">
              <p className="text-xs font-medium text-[#1C1C1E]">add or remove from playlists</p>
              {playlists.length === 0 ? (
                <p className="text-xs text-[#71717A]">
                  no playlists yet. create your first playlist below.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {playlists.map((pl) => {
                    const included = pl.subliminalIds.includes(subliminal.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => void onToggleTrackInPlaylist(pl.id, subliminal.id)}
                        className="w-full px-3 py-2 text-left text-xs bg-white border border-[#E8E8EA] hover:border-[#1C1C1E] flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="text-[#1C1C1E]">{pl.name}</span>
                        <span className="text-[#71717A]">
                          {included ? 'saved' : 'add'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleQuickCreate} className="flex gap-2 pt-2 border-t border-[#E8E8EA]">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(event) => setNewPlaylistName(event.target.value)}
                  placeholder="new playlist name (e.g. sleep loop)"
                  maxLength={80}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                />
                <button
                  type="submit"
                  disabled={!newPlaylistName.trim() || saving}
                  className="px-3.5 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>create</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Tabbed affirmation sheet */}
        <div className="p-6 space-y-6 flex-1">
          <p className="text-sm text-[#52525B] leading-relaxed">{subliminal.tagline}</p>

          <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] w-fit">
            {(['benefits', 'affirmations', 'notes'] as DrawerTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab
                    ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                    : 'text-[#71717A] hover:text-[#1C1C1E]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'benefits' && (
            <div className="border-t border-[#E8E8EA] pt-5 space-y-4">
              <p className="text-xs text-[#71717A]">with this subliminal, you are:</p>
              <ul className="space-y-3">
                {subliminal.benefits.map((benefit, index) => (
                  <li
                    key={`${subliminal.id}-b-${index}`}
                    className="flex items-baseline gap-4 text-sm text-[#1C1C1E] leading-relaxed"
                  >
                    <span className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'affirmations' && (
            <div className="border-t border-[#E8E8EA] pt-5 space-y-4">
              {(!subliminal.audioNote || /“are” over “have”|"are" over "have"/i.test(subliminal.audioNote)) ? (
                <p className="text-xs text-[#52525B] leading-relaxed bg-white border border-[#E8E8EA] p-4">
                  {ARE_OVER_HAVE_PHILOSOPHY}
                </p>
              ) : (
                <p className="text-xs text-[#52525B] leading-relaxed bg-white border border-[#E8E8EA] p-4">
                  {subliminal.audioNote}
                </p>
              )}
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-[#71717A]">
                  {(!subliminal.audioNote || /“are” over “have”|"are" over "have"/i.test(subliminal.audioNote))
                    ? `${subliminal.affirmations.length} “are” affirmations`
                    : `${subliminal.affirmations.length} affirmations`}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyAffirmations()}
                  className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'copied' : 'copy sheet'}</span>
                </button>
              </div>
              <div className="space-y-3 bg-white border border-[#E8E8EA] p-5">
                {subliminal.affirmations.map((line, index) => (
                  <p
                    key={`${subliminal.id}-a-${index}`}
                    className="font-serif italic text-lg leading-snug text-[#1C1C1E]"
                  >
                    “{line}”
                  </p>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="border-t border-[#E8E8EA] pt-5 space-y-6 text-sm text-[#52525B] leading-relaxed">
              <div className="space-y-1.5">
                <p className="text-xs text-[#71717A]">the formula</p>
                <p className="text-[#1C1C1E]">{subliminal.audioNote || DEFAULT_FORMULA_NOTE}</p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#E8E8EA]">
                <p className="text-xs text-[#71717A]">listening tips</p>
                <ul className="space-y-3">
                  {LISTENING_TIPS.map((tip, index) => (
                    <li key={`tip-${index}`} className="flex items-baseline gap-3 text-xs leading-relaxed">
                      <span className="text-[#A1A1AA] tabular-nums shrink-0">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[#52525B]">{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#E8E8EA]">
                <p className="text-xs text-[#71717A]">manifestation boosters</p>
                <div className="space-y-3">
                  {BOOSTER_PRACTICES.map((booster) => (
                    <div key={booster.title} className="bg-white border border-[#E8E8EA] p-4 space-y-1">
                      <p className="font-serif text-lg text-[#1C1C1E]">{booster.title}</p>
                      <p className="text-xs text-[#52525B] leading-relaxed">{booster.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8E8EA] space-y-2">
                <p className="text-xs text-[#52525B] leading-relaxed">
                  join me on my subliminal glow-up journey as i use my own subliminals. have been
                  a subliminal maker for five years on my own on-and-off. joined the subliminal
                  world 2018 !
                </p>
                <p className="text-xs text-[#71717A] leading-relaxed">{MEDICAL_DISCLAIMER}</p>
                <p className="font-serif italic text-base text-[#1C1C1E] pt-1">toodles !</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
