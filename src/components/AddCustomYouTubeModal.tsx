import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  ListVideo,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  isValidOptionalYouTubeUrl,
  type CreatorYouTubeVideo,
  type Playlist,
} from '../types';

interface ResolvedYouTubePlaylist {
  playlistId: string;
  title: string;
  authorName: string;
  youtubeUrl: string;
  items: CreatorYouTubeVideo[];
  note?: string;
}

interface YouTubeResolveResponse {
  kind: 'video' | 'playlist';
  video?: CreatorYouTubeVideo;
  playlist?: ResolvedYouTubePlaylist;
  note?: string;
  error?: string;
}

interface AddCustomYouTubeModalProps {
  isOpen: boolean;
  playlists: Playlist[];
  initialPlaylistId?: string | null;
  onClose: () => void;
  onAddVideosToPlaylist: (
    playlistId: string,
    videos: CreatorYouTubeVideo[],
  ) => Promise<boolean>;
  onCreatePlaylistWithVideos: (
    name: string,
    description: string,
    videos: CreatorYouTubeVideo[],
  ) => Promise<boolean>;
}

const CREATE_NEW_OPTION = '__create_new__';

export function AddCustomYouTubeModal({
  isOpen,
  playlists,
  initialPlaylistId = null,
  onClose,
  onAddVideosToPlaylist,
  onCreatePlaylistWithVideos,
}: AddCustomYouTubeModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resolved, setResolved] = useState<YouTubeResolveResponse | null>(null);
  const [importMode, setImportMode] = useState<'video' | 'playlist'>('video');
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [videoTitleDraft, setVideoTitleDraft] = useState('');
  const [targetPlaylistId, setTargetPlaylistId] = useState<string>(CREATE_NEW_OPTION);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUrlInput('');
    setLoading(false);
    setError('');
    setResolved(null);
    setImportMode('video');
    setSelectedVideoIds([]);
    setVideoTitleDraft('');
    setNewPlaylistName('');
    setNewPlaylistDesc('');
    setSaving(false);
    if (initialPlaylistId && playlists.some((p) => p.id === initialPlaylistId)) {
      setTargetPlaylistId(initialPlaylistId);
    } else if (playlists.length > 0) {
      setTargetPlaylistId(playlists[0].id);
    } else {
      setTargetPlaylistId(CREATE_NEW_OPTION);
    }
  }, [isOpen, initialPlaylistId, playlists]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const targetPlaylist = useMemo(
    () => playlists.find((p) => p.id === targetPlaylistId) || null,
    [playlists, targetPlaylistId],
  );

  const selectedPlaylistVideos = useMemo(() => {
    const items = resolved?.playlist?.items || [];
    const chosen = new Set(selectedVideoIds);
    return items.filter((item) => chosen.has(item.youtubeId));
  }, [resolved?.playlist?.items, selectedVideoIds]);

  const hasBothVideoAndPlaylist = Boolean(resolved?.video && resolved?.playlist);

  const remainingSlots = useMemo(() => {
    if (targetPlaylistId === CREATE_NEW_OPTION) {
      return FIELD_LIMITS.maxPlaylistTracks;
    }
    if (!targetPlaylist) return 0;
    return Math.max(0, FIELD_LIMITS.maxPlaylistTracks - targetPlaylist.subliminalIds.length);
  }, [targetPlaylistId, targetPlaylist]);

  if (!isOpen) return null;

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('paste a youtube video or playlist link first.');
      return;
    }
    setLoading(true);
    setError('');
    setResolved(null);

    try {
      const response = await fetch(
        `/api/youtube/resolve?url=${encodeURIComponent(trimmed)}`,
      );
      const data = (await response.json()) as YouTubeResolveResponse;
      if (!response.ok || (!data.video && !data.playlist)) {
        setError(data.error || 'could not load that youtube link.');
        return;
      }

      setResolved(data);
      const nextMode: 'video' | 'playlist' =
        data.kind === 'playlist' && data.playlist ? 'playlist' : 'video';
      setImportMode(nextMode);

      if (data.video) {
        setVideoTitleDraft(data.video.title.slice(0, FIELD_LIMITS.subliminalTitle));
      }

      if (data.playlist) {
        setSelectedVideoIds(data.playlist.items.map((item) => item.youtubeId));
        setNewPlaylistName(data.playlist.title.slice(0, FIELD_LIMITS.playlistName));
        setNewPlaylistDesc(
          data.playlist.authorName
            ? `imported from ${data.playlist.authorName}`.slice(
                0,
                FIELD_LIMITS.playlistDescription,
              )
            : '',
        );
        if (!initialPlaylistId) {
          setTargetPlaylistId(CREATE_NEW_OPTION);
        }
      } else if (data.video) {
        setNewPlaylistName(data.video.title.slice(0, FIELD_LIMITS.playlistName));
        setNewPlaylistDesc('');
        if (initialPlaylistId && playlists.some((p) => p.id === initialPlaylistId)) {
          setTargetPlaylistId(initialPlaylistId);
        } else if (playlists.length > 0) {
          setTargetPlaylistId(playlists[0].id);
        } else {
          setTargetPlaylistId(CREATE_NEW_OPTION);
        }
      }
    } catch {
      setError('could not reach the server to read that link. please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleToggleVideoSelection(youtubeId: string) {
    setSelectedVideoIds((prev) =>
      prev.includes(youtubeId)
        ? prev.filter((id) => id !== youtubeId)
        : [...prev, youtubeId],
    );
  }

  function handleSelectAll() {
    setSelectedVideoIds((resolved?.playlist?.items || []).map((item) => item.youtubeId));
  }

  function handleClearAll() {
    setSelectedVideoIds([]);
  }

  async function handleSave() {
    if (saving || !resolved) return;

    const videosToSave: CreatorYouTubeVideo[] =
      importMode === 'playlist'
        ? selectedPlaylistVideos
        : resolved.video
          ? [
              {
                ...resolved.video,
                title:
                  videoTitleDraft.trim().slice(0, FIELD_LIMITS.subliminalTitle) ||
                  resolved.video.title,
              },
            ]
          : [];

    if (videosToSave.length === 0) {
      setError('select at least one video to add.');
      return;
    }

    if (targetPlaylistId === CREATE_NEW_OPTION && !newPlaylistName.trim()) {
      setError('enter a name for the new playlist.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const ok =
        targetPlaylistId === CREATE_NEW_OPTION
          ? await onCreatePlaylistWithVideos(
              newPlaylistName.trim().slice(0, FIELD_LIMITS.playlistName),
              newPlaylistDesc.trim().slice(0, FIELD_LIMITS.playlistDescription),
              videosToSave,
            )
          : await onAddVideosToPlaylist(targetPlaylistId, videosToSave);

      if (ok) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  const activeCount =
    importMode === 'playlist' ? selectedPlaylistVideos.length : resolved?.video ? 1 : 0;
  const safeExternalPlaylistUrl =
    resolved?.playlist?.youtubeUrl && isValidOptionalYouTubeUrl(resolved.playlist.youtubeUrl)
      ? resolved.playlist.youtubeUrl
      : '';
  const safeExternalVideoUrl =
    resolved?.video?.youtubeUrl && isValidOptionalYouTubeUrl(resolved.video.youtubeUrl)
      ? resolved.video.youtubeUrl
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[var(--pl-modal-backdrop)] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-youtube-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[var(--pl-bg)] border border-[var(--pl-border)] shadow-xl flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-[var(--pl-surface)] border-b border-[var(--pl-border)] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <p className="text-[11px] text-[var(--pl-subtle)]">custom youtube link</p>
            <h2
              id="add-youtube-modal-title"
              className="font-serif text-2xl sm:text-3xl text-[var(--pl-ink)] leading-tight"
            >
              add a video or playlist
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close modal"
            className="p-1.5 text-[var(--pl-subtle)] hover:text-[var(--pl-ink)] hover:bg-[var(--pl-soft)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <form onSubmit={handleLookup} className="space-y-2.5">
            <label htmlFor="custom-youtube-url" className="text-xs text-[var(--pl-muted)] block">
              youtube video or public playlist url
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2 className="w-3.5 h-3.5 text-[var(--pl-faint)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="custom-youtube-url"
                  type="text"
                  value={urlInput}
                  onChange={(event) => {
                    setUrlInput(event.target.value);
                    if (error) setError('');
                  }}
                  placeholder="https://www.youtube.com/watch?v=... or /playlist?list=..."
                  autoFocus
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="px-5 py-2.5 text-xs font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{loading ? 'loading...' : 'load link'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[var(--pl-subtle)] leading-relaxed">
              supports youtube.com, youtu.be, shorts, and public playlists (up to 15 tracks per
              playlist feed). private, watch later, and mix playlists aren&rsquo;t accessible.
            </p>
          </form>

          {error && (
            <div className="bg-[var(--pl-surface)] border border-[var(--pl-ink)] px-4 py-3 text-xs text-[var(--pl-ink)]">
              {error}
            </div>
          )}

          {resolved && (
            <div className="space-y-5 pt-4 border-t border-[var(--pl-border)]">
              {(resolved.note || resolved.playlist?.note) && (
                <p className="text-[11px] text-[var(--pl-muted)] bg-[var(--pl-soft)] border border-[var(--pl-border)] px-3.5 py-2.5">
                  {importMode === 'playlist' && resolved.playlist?.note
                    ? resolved.playlist.note
                    : resolved.note}
                </p>
              )}

              {hasBothVideoAndPlaylist && (
                <div className="grid grid-cols-2 border border-[var(--pl-border-strong)] bg-[var(--pl-surface)]">
                  <button
                    type="button"
                    onClick={() => setImportMode('video')}
                    className={`px-3 py-2 text-xs transition-colors cursor-pointer ${
                      importMode === 'video'
                        ? 'bg-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                        : 'text-[var(--pl-muted)] hover:text-[var(--pl-ink)]'
                    }`}
                  >
                    this video only
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('playlist');
                      if (!initialPlaylistId) setTargetPlaylistId(CREATE_NEW_OPTION);
                    }}
                    className={`px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      importMode === 'playlist'
                        ? 'bg-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                        : 'text-[var(--pl-muted)] hover:text-[var(--pl-ink)]'
                    }`}
                  >
                    <ListVideo className="w-3.5 h-3.5" />
                    <span>playlist ({resolved.playlist?.items.length || 0})</span>
                  </button>
                </div>
              )}

              {/* Video Preview */}
              {importMode === 'video' && resolved.video && (
                <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <img
                      src={resolved.video.thumbnailUrl}
                      alt={resolved.video.title}
                      className="w-full sm:w-36 aspect-video object-cover bg-[var(--pl-soft)] shrink-0 border border-[var(--pl-border)]"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--pl-subtle)]">track title</span>
                        <input
                          type="text"
                          value={videoTitleDraft}
                          onChange={(event) => setVideoTitleDraft(event.target.value)}
                          maxLength={FIELD_LIMITS.subliminalTitle}
                          className="w-full px-2.5 py-1.5 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
                        />
                      </label>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pl-subtle)]">
                        <span className="truncate">
                          {resolved.video.creatorName} · {resolved.video.creatorHandle}
                        </span>
                        {safeExternalVideoUrl && (
                          <a
                            href={safeExternalVideoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--pl-muted)] hover:text-[var(--pl-ink)] shrink-0"
                          >
                            <span>open</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Playlist Preview */}
              {importMode === 'playlist' && resolved.playlist && (
                <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--pl-soft)] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--pl-ink)] truncate">
                        {resolved.playlist.title}
                      </p>
                      <p className="text-[11px] text-[var(--pl-subtle)] tabular-nums">
                        {resolved.playlist.authorName} · {selectedVideoIds.length} of{' '}
                        {resolved.playlist.items.length} selected
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      {safeExternalPlaylistUrl && (
                        <a
                          href={safeExternalPlaylistUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--pl-muted)] hover:text-[var(--pl-ink)] inline-flex items-center gap-1"
                        >
                          <span>youtube</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="text-[var(--pl-muted)] underline underline-offset-4 hover:text-[var(--pl-ink)] cursor-pointer"
                      >
                        all
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="text-[var(--pl-muted)] underline underline-offset-4 hover:text-[var(--pl-ink)] cursor-pointer"
                      >
                        none
                      </button>
                    </div>
                  </div>

                  <div className="max-h-60 overflow-y-auto divide-y divide-[var(--pl-soft)]">
                    {resolved.playlist.items.map((item) => {
                      const checked = selectedVideoIds.includes(item.youtubeId);
                      return (
                        <button
                          key={item.youtubeId}
                          type="button"
                          onClick={() => handleToggleVideoSelection(item.youtubeId)}
                          className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--pl-bg)] transition-colors cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 shrink-0 flex items-center justify-center border ${
                              checked
                                ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                                : 'bg-[var(--pl-surface)] border-[var(--pl-border-strong)]'
                            }`}
                          >
                            {checked && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <img
                            src={item.thumbnailUrl}
                            alt=""
                            className="w-12 aspect-video object-cover bg-[var(--pl-soft)] shrink-0 border border-[var(--pl-border)]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-[var(--pl-ink)] truncate">{item.title}</p>
                            <p className="text-[11px] text-[var(--pl-faint)] truncate">
                              {item.creatorName}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Destination playlist picker */}
              <div className="space-y-3 bg-[var(--pl-surface)] border border-[var(--pl-border)] p-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-[var(--pl-muted)]">save to</span>
                  <select
                    value={targetPlaylistId}
                    onChange={(event) => setTargetPlaylistId(event.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
                  >
                    <option value={CREATE_NEW_OPTION}>create a new playlist</option>
                    {playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} ({pl.subliminalIds.length}/{FIELD_LIMITS.maxPlaylistTracks})
                      </option>
                    ))}
                  </select>
                </label>

                {targetPlaylistId === CREATE_NEW_OPTION ? (
                  <div className="space-y-2.5 pt-1">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[var(--pl-subtle)]">new playlist name</span>
                      <input
                        type="text"
                        value={newPlaylistName}
                        onChange={(event) => setNewPlaylistName(event.target.value)}
                        maxLength={FIELD_LIMITS.playlistName}
                        placeholder="e.g. evening glow loop"
                        className="w-full px-3 py-2 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[var(--pl-subtle)]">
                        short note (optional)
                      </span>
                      <input
                        type="text"
                        value={newPlaylistDesc}
                        onChange={(event) => setNewPlaylistDesc(event.target.value)}
                        maxLength={FIELD_LIMITS.playlistDescription}
                        placeholder="custom youtube tracks..."
                        className="w-full px-3 py-2 text-sm bg-[var(--pl-surface)] text-[var(--pl-ink)] placeholder:text-[var(--pl-faint)] border border-[var(--pl-border-strong)] focus:border-[var(--pl-ink)] outline-none"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--pl-subtle)] tabular-nums">
                    {remainingSlots} {remainingSlots === 1 ? 'slot' : 'slots'} left in “
                    {targetPlaylist?.name}”. duplicates are skipped automatically.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[var(--pl-surface)] border-t border-[var(--pl-border)] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[var(--pl-muted)] hover:text-[var(--pl-ink)] cursor-pointer"
          >
            cancel
          </button>
          <button
            type="button"
            disabled={
              saving ||
              !resolved ||
              activeCount === 0 ||
              (targetPlaylistId === CREATE_NEW_OPTION && !newPlaylistName.trim()) ||
              (targetPlaylistId !== CREATE_NEW_OPTION && remainingSlots === 0)
            }
            onClick={() => void handleSave()}
            className="px-5 py-2 text-xs font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>
              {saving
                ? 'saving...'
                : importMode === 'playlist'
                  ? `add ${activeCount} ${activeCount === 1 ? 'video' : 'videos'}`
                  : 'add video'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
