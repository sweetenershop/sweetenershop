import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  ListPlus,
  Play,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  type CreatorYouTubeVideo,
  type CuratedSubliminalCreator,
  type Playlist,
} from '../types';

interface CreatorCatalogModalProps {
  creator: CuratedSubliminalCreator | null;
  onClose: () => void;
  playlists: Playlist[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onToggleCreatorVideoInPlaylist: (
    playlistId: string,
    video: CreatorYouTubeVideo,
  ) => Promise<void>;
  onCreatePlaylistWithCreatorVideo: (
    name: string,
    video: CreatorYouTubeVideo,
  ) => Promise<void>;
}

function formatPublishedDate(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .toLowerCase();
}

export function CreatorCatalogModal({
  creator,
  onClose,
  playlists,
  isSignedIn,
  onRequireSignIn,
  onToggleCreatorVideoInPlaylist,
  onCreatePlaylistWithCreatorVideo,
}: CreatorCatalogModalProps) {
  const [videos, setVideos] = useState<CreatorYouTubeVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [videoQuery, setVideoQuery] = useState('');
  const [previewVideo, setPreviewVideo] = useState<CreatorYouTubeVideo | null>(null);
  const [openPickerVideoId, setOpenPickerVideoId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadVideos = useCallback(
    async (creatorId: string, forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const resp = await fetch(
          `/api/youtube/creators/${encodeURIComponent(creatorId)}/videos${forceRefresh ? '?refresh=1' : ''}`,
        );
        const data = (await resp.json()) as {
          items?: CreatorYouTubeVideo[];
          error?: string;
        };
        if (!resp.ok) {
          throw new Error(data.error || 'could not load this creator’s videos right now.');
        }
        const items = Array.isArray(data.items) ? data.items : [];
        setVideos(items);
        setPreviewVideo((prev) =>
          prev && items.some((v) => v.id === prev.id) ? prev : null,
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message.toLowerCase()
            : 'could not load videos from youtube right now.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!creator) {
      setVideos([]);
      setPreviewVideo(null);
      setOpenPickerVideoId(null);
      setVideoQuery('');
      setNewPlaylistName('');
      setError('');
      return;
    }
    setPreviewVideo(null);
    setOpenPickerVideoId(null);
    setVideoQuery('');
    setNewPlaylistName('');
    void loadVideos(creator.id, false);
  }, [creator, loadVideos]);

  useEffect(() => {
    if (!creator) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [creator, onClose]);

  const filteredVideos = useMemo(() => {
    const q = videoQuery.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.tagline.toLowerCase().includes(q),
    );
  }, [videos, videoQuery]);

  if (!creator) return null;

  async function handleToggle(playlistId: string, video: CreatorYouTubeVideo) {
    const key = `${playlistId}:${video.id}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      await onToggleCreatorVideoInPlaylist(playlistId, video);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickCreate(event: React.FormEvent, video: CreatorYouTubeVideo) {
    event.preventDefault();
    const trimmed = newPlaylistName.trim().slice(0, FIELD_LIMITS.playlistName);
    if (!trimmed || busyKey) return;
    setBusyKey(`create:${video.id}`);
    try {
      await onCreatePlaylistWithCreatorVideo(trimmed, video);
      setNewPlaylistName('');
    } finally {
      setBusyKey(null);
    }
  }

  function countPlaylistsContaining(videoId: string): number {
    return playlists.filter((pl) => pl.subliminalIds.includes(videoId)).length;
  }

  const hasValidPreviewEmbed =
    previewVideo && /^[a-zA-Z0-9_-]{11}$/.test(previewVideo.youtubeId);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1C1E]/35 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${creator.name} catalog`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAFAFA] w-full max-w-2xl h-full overflow-y-auto border-l border-[#E8E8EA] flex flex-col">
        {/* Sticky header */}
        <div className="sticky top-0 z-10 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-[#E8E8EA] px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#71717A] truncate">
              <span>{creator.handle}</span>
              <span aria-hidden="true">·</span>
              <span>curated subliminal creator</span>
            </div>
            <h2 className="font-serif text-2xl leading-tight text-[#1C1C1E] truncate mt-0.5">
              {creator.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading || refreshing}
              onClick={() => void loadVideos(creator.id, true)}
              title="refresh latest uploads"
              aria-label="refresh creator videos"
              className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <a
              href={creator.youtubeUrl}
              target="_blank"
              rel="noreferrer"
              title="open channel on youtube"
              aria-label="open channel on youtube"
              className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="close creator catalog"
              className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Creator intro & optional embedded preview */}
        <div className="bg-white border-b border-[#E8E8EA] px-6 py-5 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[#71717A]">{creator.focus}</p>
            <p className="text-sm text-[#52525B] leading-relaxed">{creator.description}</p>
          </div>

          {hasValidPreviewEmbed && previewVideo && (
            <div className="space-y-3 pt-2 border-t border-[#F2F2F3]">
              <div className="aspect-video w-full bg-[#1C1C1E] border border-[#E8E8EA] overflow-hidden">
                <iframe
                  key={previewVideo.youtubeId}
                  title={previewVideo.title}
                  src={`https://www.youtube-nocookie.com/embed/${previewVideo.youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-serif text-lg text-[#1C1C1E] leading-snug flex-1 min-w-0">
                  {previewVideo.title}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSignedIn) {
                        onRequireSignIn();
                        return;
                      }
                      setOpenPickerVideoId((prev) =>
                        prev === previewVideo.id ? null : previewVideo.id,
                      );
                    }}
                    className="px-3 py-1.5 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>
                      {countPlaylistsContaining(previewVideo.id) > 0
                        ? `in ${countPlaylistsContaining(previewVideo.id)} playlist${countPlaylistsContaining(previewVideo.id) === 1 ? '' : 's'}`
                        : 'add to playlist'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVideo(null)}
                    className="px-2.5 py-1.5 text-xs border border-[#E8E8EA] text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E] cursor-pointer"
                  >
                    hide player
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Filter within this creator's loaded uploads */}
          {!loading && videos.length > 0 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={videoQuery}
                onChange={(event) => setVideoQuery(event.target.value)}
                placeholder={`filter ${videos.length} latest uploads from ${creator.name.toLowerCase()}...`}
                aria-label={`filter videos from ${creator.name}`}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAFAFA] border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
              />
            </div>
          )}
        </div>

        {/* Video catalog list */}
        <div className="p-6 flex-1 space-y-4">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="bg-white border border-[#E8E8EA] p-4 flex gap-4 animate-pulse"
                >
                  <div className="w-28 sm:w-36 aspect-video bg-[#F2F2F3] shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3 w-1/3 bg-[#F2F2F3]" />
                    <div className="h-4 w-4/5 bg-[#F2F2F3]" />
                    <div className="h-3 w-2/3 bg-[#F2F2F3]" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="bg-white border border-[#E8E8EA] p-10 text-center space-y-3">
              <p className="font-serif italic text-2xl text-[#1C1C1E]">
                could not reach youtube feed
              </p>
              <p className="text-xs text-[#71717A] max-w-sm mx-auto">{error}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void loadVideos(creator.id, true)}
                  className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
                >
                  try again
                </button>
                <a
                  href={creator.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1.5"
                >
                  <span>open on youtube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="bg-white border border-[#E8E8EA] p-10 text-center space-y-2">
              <p className="font-serif italic text-2xl text-[#1C1C1E]">no uploads match</p>
              <p className="text-xs text-[#71717A]">
                try clearing your filter or refreshing this creator’s latest videos.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {filteredVideos.map((video) => {
                  const savedCount = countPlaylistsContaining(video.id);
                  const isPickerOpen = openPickerVideoId === video.id;
                  const isPreviewing = previewVideo?.id === video.id;
                  const pubLabel = formatPublishedDate(video.publishedAt);

                  return (
                    <article
                      key={video.id}
                      className={`bg-white border transition-colors ${
                        isPreviewing ? 'border-[#1C1C1E]' : 'border-[#E8E8EA]'
                      }`}
                    >
                      <div className="p-3.5 flex flex-col sm:flex-row gap-3.5">
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(video)}
                          aria-label={`preview ${video.title}`}
                          className="relative w-full sm:w-36 aspect-video bg-[#1C1C1E] shrink-0 overflow-hidden group cursor-pointer"
                        >
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                          <span className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                            <span className="w-8 h-8 bg-[#FAFAFA]/90 text-[#1C1C1E] flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </button>

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                          <div className="space-y-1">
                            <p className="text-[11px] text-[#71717A] tabular-nums">
                              {video.category}
                              {pubLabel ? ` · ${pubLabel}` : ''}
                            </p>
                            <button
                              type="button"
                              onClick={() => setPreviewVideo(video)}
                              className="text-left font-serif text-lg leading-snug text-[#1C1C1E] hover:opacity-75 transition-opacity line-clamp-2 cursor-pointer"
                            >
                              {video.title}
                            </button>
                            {video.tagline && (
                              <p className="text-xs text-[#52525B] leading-relaxed line-clamp-2">
                                {video.tagline}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isSignedIn) {
                                  onRequireSignIn();
                                  return;
                                }
                                setOpenPickerVideoId((prev) =>
                                  prev === video.id ? null : video.id,
                                );
                              }}
                              className={`px-3 py-1.5 text-xs border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                                savedCount > 0 || isPickerOpen
                                  ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                                  : 'bg-white border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E]'
                              }`}
                            >
                              {savedCount > 0 ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <ListPlus className="w-3 h-3" />
                              )}
                              <span>
                                {savedCount > 0
                                  ? `saved (${savedCount})`
                                  : 'add to playlist'}
                              </span>
                            </button>

                            <a
                              href={video.youtubeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1.5 text-xs text-[#71717A] hover:text-[#1C1C1E] inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <span>youtube</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>

                      {isPickerOpen && (
                        <div className="px-4 py-3.5 bg-[#FAFAFA] border-t border-[#E8E8EA] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-[#1C1C1E]">
                              save to your playlists
                            </p>
                            <button
                              type="button"
                              onClick={() => setOpenPickerVideoId(null)}
                              className="text-[11px] text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                            >
                              done
                            </button>
                          </div>

                          {playlists.length === 0 ? (
                            <p className="text-xs text-[#71717A]">
                              no playlists yet — create one below to add this video.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {playlists.map((pl) => {
                                const included = pl.subliminalIds.includes(video.id);
                                const isBusy = busyKey === `${pl.id}:${video.id}`;
                                const isFull =
                                  !included &&
                                  pl.subliminalIds.length >= FIELD_LIMITS.maxPlaylistTracks;
                                return (
                                  <button
                                    key={`${video.id}-${pl.id}`}
                                    type="button"
                                    disabled={isBusy || isFull}
                                    onClick={() => void handleToggle(pl.id, video)}
                                    className="w-full px-3 py-2 text-left text-xs bg-white border border-[#E8E8EA] hover:border-[#1C1C1E] disabled:opacity-45 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                                  >
                                    <span className="text-[#1C1C1E] truncate">{pl.name}</span>
                                    <span className="text-[#71717A] shrink-0">
                                      {isBusy
                                        ? 'saving...'
                                        : isFull
                                          ? 'playlist full'
                                          : included
                                            ? 'saved ✓'
                                            : 'add'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <form
                            onSubmit={(event) => void handleQuickCreate(event, video)}
                            className="flex gap-2 pt-2 border-t border-[#E8E8EA]"
                          >
                            <input
                              type="text"
                              value={newPlaylistName}
                              onChange={(event) => setNewPlaylistName(event.target.value)}
                              placeholder="new playlist name (e.g. mixed glow-up)"
                              maxLength={FIELD_LIMITS.playlistName}
                              className="flex-1 px-3 py-2 text-xs bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                            />
                            <button
                              type="submit"
                              disabled={!newPlaylistName.trim() || Boolean(busyKey)}
                              className="px-3.5 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>create</span>
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#71717A] pt-2 text-center leading-relaxed">
                showing up to 15 latest public uploads from {creator.handle}. added tracks play
                right inside your playlists with auto-advance and mini player support.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
