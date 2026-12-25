import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  formatReadableDate,
  getTodayDateKey,
  isValidJournalPhotoUrl,
  isValidSafeUrl,
  JOURNAL_CATEGORIES,
  VISION_CATEGORIES,
  type JournalCategory,
  type JournalEntry,
  type PinterestBoard,
  type PinterestPin,
  type VisionCategory,
  type VisionItem,
} from '../types';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import { FeatherImage } from './FeatherImage';

interface JournalViewProps {
  isSignedIn: boolean;
  entries: JournalEntry[];
  visionItems: VisionItem[];
  onRequireSignIn: () => void;
  onCreateEntry: (payload: {
    title: string;
    category: JournalCategory;
    mood: string;
    entryDate: string;
    body: string;
    photoUrls: string[];
  }) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    payload: {
      title: string;
      category: JournalCategory;
      mood: string;
      entryDate: string;
      body: string;
      photoUrls: string[];
    },
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onCreateVision: (payload: {
    caption: string;
    intention: string;
    category: VisionCategory;
    imageUrl: string;
  }) => Promise<void>;
  onDeleteVision: (itemId: string) => Promise<void>;
}

type DeskMode = 'journal' | 'vision';

export function JournalView({
  isSignedIn,
  entries,
  visionItems,
  onRequireSignIn,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onCreateVision,
  onDeleteVision,
}: JournalViewProps) {
  const [mode, setMode] = useState<DeskMode>('journal');
  const [filterCat, setFilterCat] = useState<'all' | JournalCategory>('all');

  // Journal form state
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<JournalCategory>('scripting');
  const [mood, setMood] = useState('');
  const [entryDate, setEntryDate] = useState(getTodayDateKey());
  const [body, setBody] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoLinkInput, setPhotoLinkInput] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Vision form state
  const [caption, setCaption] = useState('');
  const [intention, setIntention] = useState('');
  const [visionCat, setVisionCat] = useState<VisionCategory>('lifestyle');
  const [imageUrl, setImageUrl] = useState('');
  const [visionError, setVisionError] = useState('');
  const [savingVision, setSavingVision] = useState(false);

  // Pinterest OAuth & Pin Browser state
  const [pinterestConfigured, setPinterestConfigured] = useState<boolean>(true);
  const [pinterestConnected, setPinterestConnected] = useState<boolean>(false);
  const [pinterestStatusLoading, setPinterestStatusLoading] = useState<boolean>(false);
  const [pinterestConnecting, setPinterestConnecting] = useState<boolean>(false);
  const [pinterestError, setPinterestError] = useState<string>('');
  const [pinterestBoards, setPinterestBoards] = useState<PinterestBoard[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('all');
  const [pinterestPins, setPinterestPins] = useState<PinterestPin[]>([]);
  const [pinsBookmark, setPinsBookmark] = useState<string | null>(null);
  const [loadingPins, setLoadingPins] = useState<boolean>(false);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [recentlyPinnedUrls, setRecentlyPinnedUrls] = useState<Set<string>>(() => new Set());
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const visionFormRef = useRef<HTMLFormElement | null>(null);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => filterCat === 'all' || entry.category === filterCat);
  }, [entries, filterCat]);

  const savedVisionByUrl = useMemo(() => {
    const map = new Map<string, VisionItem>();
    for (const item of visionItems) {
      if (item.imageUrl) {
        map.set(item.imageUrl, item);
      }
    }
    return map;
  }, [visionItems]);

  const savedVisionImageSet = useMemo(() => {
    const set = new Set<string>(recentlyPinnedUrls);
    for (const url of savedVisionByUrl.keys()) {
      set.add(url);
    }
    return set;
  }, [savedVisionByUrl, recentlyPinnedUrls]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadPinterestData = useCallback(async (boardId: string = 'all', appendBookmark?: string) => {
    setLoadingPins(true);
    setPinterestError('');
    try {
      if (!appendBookmark) {
        const boardsRes = await fetch('/api/pinterest/boards', { credentials: 'include' });
        if (boardsRes.status === 401) {
          setPinterestConnected(false);
          setPinterestBoards([]);
          setPinterestPins([]);
          return;
        }
        if (boardsRes.ok) {
          const boardsJson = (await boardsRes.json()) as { items?: PinterestBoard[] };
          setPinterestBoards(Array.isArray(boardsJson.items) ? boardsJson.items : []);
        }
      }

      const params = new URLSearchParams();
      if (boardId !== 'all') params.set('boardId', boardId);
      if (appendBookmark) params.set('bookmark', appendBookmark);

      const pinsRes = await fetch(`/api/pinterest/pins?${params.toString()}`, {
        credentials: 'include',
      });
      if (pinsRes.status === 401) {
        setPinterestConnected(false);
        setPinterestBoards([]);
        setPinterestPins([]);
        return;
      }
      const pinsJson = (await pinsRes.json()) as {
        items?: PinterestPin[];
        bookmark?: string | null;
        error?: string;
      };
      if (!pinsRes.ok) {
        throw new Error(pinsJson.error || 'could not load pinterest pins.');
      }

      const incoming = Array.isArray(pinsJson.items) ? pinsJson.items : [];
      setPinterestPins((prev) => (appendBookmark ? [...prev, ...incoming] : incoming));
      setPinsBookmark(pinsJson.bookmark || null);
    } catch (err) {
      setPinterestError(err instanceof Error ? err.message : 'could not load pinterest pins.');
    } finally {
      setLoadingPins(false);
    }
  }, []);

  const refreshPinterestStatus = useCallback(async () => {
    setPinterestStatusLoading(true);
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as { configured?: boolean; connected?: boolean };
      setPinterestConfigured(Boolean(data.configured));
      const isConnected = Boolean(data.connected);
      setPinterestConnected(isConnected);
      if (isConnected) {
        void loadPinterestData('all');
      }
    } catch {
      // Non-blocking status check
    } finally {
      setPinterestStatusLoading(false);
    }
  }, [loadPinterestData]);

  useEffect(() => {
    if (!isSignedIn || mode !== 'vision') return;
    void refreshPinterestStatus();
  }, [isSignedIn, mode, refreshPinterestStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setPinterestConnecting(false);
        setPinterestError('');
        setPinterestConnected(true);
        void loadPinterestData(selectedBoardId);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setPinterestConnecting(false);
        setPinterestError(
          typeof event.data?.error === 'string'
            ? event.data.error.toLowerCase()
            : 'pinterest connection failed.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [loadPinterestData, selectedBoardId, stopPolling]);

  if (!isSignedIn) {
    return (
      <div className="max-w-6xl mx-auto px-6 pt-16">
        <div className="bg-white border border-[#E8E8EA] p-12 max-w-2xl mx-auto text-center space-y-5">
          <p className="text-xs text-[#71717A]">manifestation journal & vision board</p>
          <h1 className="font-serif text-4xl text-[#1C1C1E]">
            a private writing desk for your intentions.
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed max-w-md mx-auto">
            sign in with google to keep your scripting pages, gratitude notes, and monochrome
            vision board private and synced across devices.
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

  function resetJournalForm() {
    setEditingEntry(null);
    setTitle('');
    setCategory('scripting');
    setMood('');
    setEntryDate(getTodayDateKey());
    setBody('');
    setPhotoUrls([]);
    setPhotoLinkInput('');
    setPhotoError('');
  }

  function startEdit(entry: JournalEntry) {
    setEditingEntry(entry);
    setTitle(entry.title);
    setCategory(entry.category);
    setMood(entry.mood);
    setEntryDate(entry.entryDate);
    setBody(entry.body);
    setPhotoUrls(Array.isArray(entry.photoUrls) ? entry.photoUrls.slice(0, FIELD_LIMITS.journalMaxPhotos) : []);
    setPhotoLinkInput('');
    setPhotoError('');
  }

  async function handlePhotoFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    setPhotoError('');

    const remainingSlots = FIELD_LIMITS.journalMaxPhotos - photoUrls.length;
    if (remainingSlots <= 0) {
      setPhotoError(`you can attach up to ${FIELD_LIMITS.journalMaxPhotos} photos per entry.`);
      event.target.value = '';
      return;
    }

    const selected = Array.from(files).slice(0, remainingSlots);
    setProcessingPhoto(true);
    try {
      const nextUrls: string[] = [];
      for (const file of selected) {
        const compressed = await compressImageFileToDataUrl(file);
        if (isValidJournalPhotoUrl(compressed)) {
          nextUrls.push(compressed);
        }
      }
      if (nextUrls.length > 0) {
        setPhotoUrls((prev) => [...prev, ...nextUrls].slice(0, FIELD_LIMITS.journalMaxPhotos));
      }
      if (files.length > remainingSlots) {
        setPhotoError(`added ${remainingSlots} photo${remainingSlots === 1 ? '' : 's'} (limit ${FIELD_LIMITS.journalMaxPhotos} per entry).`);
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'could not attach that photo.');
    } finally {
      setProcessingPhoto(false);
      event.target.value = '';
    }
  }

  function handleAddPhotoLink() {
    setPhotoError('');
    const candidate = photoLinkInput.trim();
    if (!candidate) return;
    if (photoUrls.length >= FIELD_LIMITS.journalMaxPhotos) {
      setPhotoError(`you can attach up to ${FIELD_LIMITS.journalMaxPhotos} photos per entry.`);
      return;
    }
    if (!candidate.startsWith('https://') || !isValidJournalPhotoUrl(candidate)) {
      setPhotoError('please enter a valid https:// photo link.');
      return;
    }
    if (photoUrls.includes(candidate)) {
      setPhotoLinkInput('');
      return;
    }
    setPhotoUrls((prev) => [...prev, candidate]);
    setPhotoLinkInput('');
  }

  function handleRemovePhoto(index: number) {
    setPhotoUrls((prev) => prev.filter((_, idx) => idx !== index));
    setPhotoError('');
  }

  async function handleSaveEntry(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim() || savingEntry || processingPhoto) return;
    setSavingEntry(true);
    try {
      const payload = {
        title: title.trim().slice(0, FIELD_LIMITS.journalTitle),
        category,
        mood: mood.trim().slice(0, FIELD_LIMITS.journalMood),
        entryDate,
        body: body.trim().slice(0, FIELD_LIMITS.journalBody),
        photoUrls: photoUrls
          .filter((url) => isValidJournalPhotoUrl(url))
          .slice(0, FIELD_LIMITS.journalMaxPhotos),
      };
      if (editingEntry) {
        await onUpdateEntry(editingEntry.id, payload);
      } else {
        await onCreateEntry(payload);
      }
      resetJournalForm();
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleAddVision(event: React.FormEvent) {
    event.preventDefault();
    setVisionError('');
    if (!caption.trim() || !intention.trim() || savingVision) return;
    const cleanUrl = imageUrl.trim();
    if (cleanUrl && !isValidSafeUrl(cleanUrl)) {
      setVisionError('please use an https:// image link or leave the image field blank.');
      return;
    }
    setSavingVision(true);
    try {
      await onCreateVision({
        caption: caption.trim().slice(0, FIELD_LIMITS.visionCaption),
        intention: intention.trim().slice(0, FIELD_LIMITS.visionIntention),
        category: visionCat,
        imageUrl: cleanUrl.slice(0, FIELD_LIMITS.visionImageUrl),
      });
      setCaption('');
      setIntention('');
      setImageUrl('');
    } finally {
      setSavingVision(false);
    }
  }

  async function handleConnectPinterest() {
    setPinterestError('');
    setPinterestConnecting(true);
    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await res.json()) as { url?: string; error?: string; configured?: boolean };
      if (!res.ok || !data.url) {
        if (data.configured === false) setPinterestConfigured(false);
        throw new Error(data.error || 'could not start pinterest connection.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setPinterestConnecting(false);
        setPinterestError('please allow popups for this site to connect pinterest.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setPinterestConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const statusData = (await statusRes.json()) as { connected?: boolean };
            if (statusData.connected) {
              setPinterestConnected(true);
              void loadPinterestData(selectedBoardId);
            }
          }
        } catch {
          // Ignore transient close check error
        }
      }, 500);
    } catch (err) {
      setPinterestConnecting(false);
      setPinterestError(err instanceof Error ? err.message.toLowerCase() : 'pinterest connection error.');
    }
  }

  async function handleDisconnectPinterest() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Clear local state regardless
    }
    setPinterestConnected(false);
    setPinterestBoards([]);
    setPinterestPins([]);
    setPinsBookmark(null);
    setSelectedBoardId('all');
  }

  function handleSelectBoard(nextBoardId: string) {
    setSelectedBoardId(nextBoardId);
    void loadPinterestData(nextBoardId);
  }

  async function handleQuickPinToBoard(pin: PinterestPin) {
    if (pinningId) return;
    setPinningId(pin.id);
    try {
      const boardName = pinterestBoards.find((b) => b.id === pin.boardId)?.name;
      const derivedCaption = (pin.title || boardName || 'pinterest inspiration').slice(
        0,
        FIELD_LIMITS.visionCaption,
      );
      const derivedIntention = (
        pin.description ||
        pin.title ||
        'anchored cleanly on my vision board.'
      ).slice(0, FIELD_LIMITS.visionIntention);

      await onCreateVision({
        caption: derivedCaption,
        intention: derivedIntention,
        category: visionCat,
        imageUrl: pin.imageUrl.slice(0, FIELD_LIMITS.visionImageUrl),
      });
      setRecentlyPinnedUrls((prev) => {
        const next = new Set(prev);
        next.add(pin.imageUrl.slice(0, FIELD_LIMITS.visionImageUrl));
        return next;
      });
    } finally {
      setPinningId(null);
    }
  }

  async function handleDeleteVisionItem(item: VisionItem) {
    if (pinningId) return;
    setPinningId(item.id);
    try {
      await onDeleteVision(item.id);
      if (item.imageUrl) {
        setRecentlyPinnedUrls((prev) => {
          if (!prev.has(item.imageUrl)) return prev;
          const next = new Set(prev);
          next.delete(item.imageUrl);
          return next;
        });
      }
    } finally {
      setPinningId(null);
    }
  }

  function handleLoadPinIntoForm(pin: PinterestPin) {
    const boardName = pinterestBoards.find((b) => b.id === pin.boardId)?.name;
    setCaption((pin.title || boardName || 'pinterest inspiration').slice(0, FIELD_LIMITS.visionCaption));
    setIntention(
      (pin.description || pin.title || '').slice(0, FIELD_LIMITS.visionIntention),
    );
    setImageUrl(pin.imageUrl.slice(0, FIELD_LIMITS.visionImageUrl));
    visionFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <div className="max-w-6xl mx-auto px-6 pt-12 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs text-[#71717A]">private sanctuary</p>
          <h1 className="font-serif text-[clamp(2.25rem,3.6vw,3.2rem)] text-[#1C1C1E] leading-tight">
            journal & vision board
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] w-fit">
          {([
            { id: 'journal', label: 'journal entries' },
            { id: 'vision', label: 'vision board' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-4 py-1.5 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                mode === tab.id
                  ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                  : 'text-[#71717A] hover:text-[#1C1C1E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'journal' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <form
            onSubmit={handleSaveEntry}
            className="lg:col-span-5 bg-white border border-[#E8E8EA] p-6 space-y-4 lg:sticky lg:top-24"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#1C1C1E]">
                {editingEntry ? 'edit entry' : 'new entry'}
              </h2>
              {editingEntry && (
                <button
                  type="button"
                  onClick={resetJournalForm}
                  className="text-xs text-[#71717A] hover:text-[#1C1C1E] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>cancel</span>
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#52525B]">title</span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={FIELD_LIMITS.journalTitle}
                placeholder="morning scripting..."
                required
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#52525B]">type</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as JournalCategory)}
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D8] bg-white focus:border-[#1C1C1E] outline-none"
                >
                  {JOURNAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#52525B]">date</span>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(event) => setEntryDate(event.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-[#D4D4D8] bg-white focus:border-[#1C1C1E] outline-none tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#52525B]">mood (optional)</span>
              <input
                type="text"
                value={mood}
                onChange={(event) => setMood(event.target.value)}
                maxLength={FIELD_LIMITS.journalMood}
                placeholder="e.g. calm, hopeful, dreamy"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#52525B]">writing</span>
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={FIELD_LIMITS.journalBody}
                rows={6}
                required
                placeholder="write in the present tense as though it is already softly yours..."
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none resize-y leading-relaxed"
              />
              <span className="block text-right text-[11px] text-[#A1A1AA] tabular-nums">
                {body.length} / {FIELD_LIMITS.journalBody}
              </span>
            </label>

            <div className="space-y-2.5 pt-1 border-t border-[#F2F2F3]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#52525B]">
                  photos (optional · {photoUrls.length}/{FIELD_LIMITS.journalMaxPhotos})
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handlePhotoFilesSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingPhoto || photoUrls.length >= FIELD_LIMITS.journalMaxPhotos}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {processingPhoto ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3 h-3" />
                  )}
                  <span>{processingPhoto ? 'adding...' : 'upload photo'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    value={photoLinkInput}
                    onChange={(event) => setPhotoLinkInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleAddPhotoLink();
                      }
                    }}
                    placeholder="or paste https:// photo link..."
                    disabled={photoUrls.length >= FIELD_LIMITS.journalMaxPhotos}
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none disabled:bg-[#FAFAFA]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddPhotoLink}
                  disabled={!photoLinkInput.trim() || photoUrls.length >= FIELD_LIMITS.journalMaxPhotos}
                  className="px-3 py-1.5 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] disabled:opacity-40 cursor-pointer"
                >
                  add
                </button>
              </div>

              {photoError && <p className="text-xs text-[#71717A]">{photoError}</p>}

              {photoUrls.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {photoUrls.map((src, idx) => (
                    <div
                      key={`${src.slice(0, 48)}-${idx}`}
                      className="relative border border-[#E8E8EA] bg-[#FAFAFA] aspect-[4/3] overflow-hidden group"
                    >
                      <img
                        src={src}
                        alt={`entry attachment ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover grayscale"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        aria-label={`remove photo ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 bg-white/95 border border-[#E8E8EA] text-[#1C1C1E] hover:bg-[#1C1C1E] hover:text-white transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingEntry || processingPhoto}
              className="w-full px-5 py-2.5 text-sm bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {editingEntry ? 'update entry' : 'save entry'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] w-fit overflow-x-auto max-w-full">
              {(['all', ...JOURNAL_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterCat === cat
                      ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                      : 'text-[#71717A] hover:text-[#1C1C1E]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredEntries.length === 0 ? (
              <div className="bg-white border border-[#E8E8EA] p-12 text-center space-y-1.5">
                <p className="font-serif italic text-2xl text-[#1C1C1E]">blank pages waiting</p>
                <p className="text-xs text-[#71717A]">
                  your journal entries are visible only to you.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredEntries.map((entry) => {
                  const entryPhotos = Array.isArray(entry.photoUrls)
                    ? entry.photoUrls.filter((url) => isValidJournalPhotoUrl(url))
                    : [];
                  return (
                    <article
                      key={entry.id}
                      className="bg-white border border-[#E8E8EA] p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                            <span>{entry.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatReadableDate(entry.entryDate)}</span>
                            {entry.mood && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{entry.mood}</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-serif text-2xl text-[#1C1C1E] mt-1">{entry.title}</h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(entry)}
                            aria-label={`edit ${entry.title}`}
                            className="p-1.5 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteEntry(entry.id)}
                            aria-label={`delete ${entry.title}`}
                            className="p-1.5 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-[#52525B] leading-relaxed whitespace-pre-wrap">
                        {entry.body}
                      </p>
                      {entryPhotos.length > 0 && (
                        <div
                          className={`grid gap-3 pt-1 ${
                            entryPhotos.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-2'
                          }`}
                        >
                          {entryPhotos.map((src, idx) => (
                            <button
                              key={`${entry.id}-photo-${idx}`}
                              type="button"
                              onClick={() => setLightboxSrc(src)}
                              className="block w-full text-left cursor-pointer group overflow-hidden border border-[#E8E8EA]"
                            >
                              <FeatherImage
                                src={src}
                                alt={`${entry.title} photo ${idx + 1}`}
                                aspectClass="aspect-[4/3]"
                                feathered={false}
                                imgClassName="group-hover:scale-[1.02]"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          <form
            ref={visionFormRef}
            onSubmit={handleAddVision}
            className="bg-white border border-[#E8E8EA] p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
          >
            <label className="md:col-span-3 space-y-1 block">
              <span className="text-xs text-[#52525B]">caption</span>
              <input
                type="text"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                maxLength={FIELD_LIMITS.visionCaption}
                placeholder="soft morning light"
                required
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>
            <label className="md:col-span-4 space-y-1 block">
              <span className="text-xs text-[#52525B]">intention</span>
              <input
                type="text"
                value={intention}
                onChange={(event) => setIntention(event.target.value)}
                maxLength={FIELD_LIMITS.visionIntention}
                placeholder="waking up rested, calm, and glowing"
                required
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>
            <label className="md:col-span-2 space-y-1 block">
              <span className="text-xs text-[#52525B]">category</span>
              <select
                value={visionCat}
                onChange={(event) => setVisionCat(event.target.value as VisionCategory)}
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] bg-white focus:border-[#1C1C1E] outline-none"
              >
                {VISION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-3 space-y-1 block">
              <span className="text-xs text-[#52525B]">image url (optional)</span>
              <input
                type="url"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                maxLength={FIELD_LIMITS.visionImageUrl}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>
            <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#71717A]">
                {visionError || 'leave image url blank for a quiet typographic affirmation card.'}
              </span>
              <button
                type="submit"
                disabled={savingVision}
                className="px-5 py-2 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>pin to board</span>
              </button>
            </div>
          </form>

          <section className="bg-white border border-[#E8E8EA] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#71717A]">pinterest integration</p>
                <h2 className="font-serif text-2xl text-[#1C1C1E]">
                  import pins from pinterest
                </h2>
                <p className="text-xs text-[#52525B]">
                  {pinterestConnected
                    ? 'browse your saved pinterest boards and add pins straight onto your vision board.'
                    : 'connect your pinterest account to browse your boards and pin favorite imagery here.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {pinterestConnected ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void loadPinterestData(selectedBoardId)}
                      disabled={loadingPins}
                      className="px-3.5 py-2 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPins ? 'animate-spin' : ''}`} />
                      <span>refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDisconnectPinterest()}
                      className="px-3.5 py-2 text-xs border border-[#E8E8EA] text-[#71717A] hover:text-[#1C1C1E] hover:border-[#1C1C1E] cursor-pointer"
                    >
                      disconnect
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleConnectPinterest()}
                    disabled={pinterestConnecting || pinterestStatusLoading}
                    className="px-4 py-2 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {pinterestConnecting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="w-3.5 h-3.5" />
                    )}
                    <span>{pinterestConnecting ? 'connecting...' : 'connect pinterest'}</span>
                  </button>
                )}
              </div>
            </div>

            {!pinterestConfigured && !pinterestConnected && (
              <p className="text-xs text-[#71717A] bg-[#FAFAFA] border border-[#E8E8EA] px-4 py-3 leading-relaxed">
                pinterest app secrets (<code className="text-[#1C1C1E]">PINTEREST_CLIENT_ID</code> and{' '}
                <code className="text-[#1C1C1E]">PINTEREST_CLIENT_SECRET</code>) are needed in ai studio
                settings &gt; secrets before live pins can load. you can still paste any image link above anytime.
              </p>
            )}

            {pinterestError && (
              <p className="text-xs text-[#52525B] bg-[#FAFAFA] border border-[#E8E8EA] px-4 py-2.5" role="alert">
                {pinterestError}
              </p>
            )}

            {pinterestConnected && (
              <div className="space-y-5 pt-2 border-t border-[#F2F2F3]">
                {pinterestBoards.length > 0 && (
                  <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] overflow-x-auto max-w-full w-fit">
                    <button
                      type="button"
                      onClick={() => handleSelectBoard('all')}
                      className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedBoardId === 'all'
                          ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                          : 'text-[#71717A] hover:text-[#1C1C1E]'
                      }`}
                    >
                      all pins
                    </button>
                    {pinterestBoards.map((board) => (
                      <button
                        key={board.id}
                        type="button"
                        onClick={() => handleSelectBoard(board.id)}
                        className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedBoardId === board.id
                            ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                            : 'text-[#71717A] hover:text-[#1C1C1E]'
                        }`}
                      >
                        {board.name.toLowerCase()}
                      </button>
                    ))}
                  </div>
                )}

                {loadingPins && pinterestPins.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#71717A] inline-flex items-center justify-center gap-2 w-full">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>loading your pins...</span>
                  </div>
                ) : pinterestPins.length === 0 ? (
                  <p className="text-xs text-[#71717A] py-6 text-center">
                    no image pins found in this selection yet.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {pinterestPins.map((pin) => {
                        const pinUrl = pin.imageUrl.slice(0, FIELD_LIMITS.visionImageUrl);
                        const savedItem = savedVisionByUrl.get(pinUrl) || savedVisionByUrl.get(pin.imageUrl);
                        const alreadyPinned =
                          Boolean(savedItem) ||
                          savedVisionImageSet.has(pinUrl) ||
                          savedVisionImageSet.has(pin.imageUrl);
                        const isPinning =
                          pinningId === pin.id || (savedItem ? pinningId === savedItem.id : false);
                        return (
                          <div
                            key={pin.id}
                            className="border border-[#E8E8EA] bg-[#FAFAFA] flex flex-col justify-between"
                          >
                            <div className="p-2 pb-0">
                              <FeatherImage
                                src={pin.imageUrl}
                                alt={pin.title || 'pinterest pin'}
                                aspectClass="aspect-[4/3]"
                                feathered={false}
                              />
                            </div>
                            <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                              <div className="space-y-0.5">
                                {pin.title && (
                                  <p className="text-xs font-medium text-[#1C1C1E] line-clamp-1">
                                    {pin.title.toLowerCase()}
                                  </p>
                                )}
                                {pin.description && (
                                  <p className="text-[11px] text-[#71717A] line-clamp-2 leading-snug">
                                    {pin.description.toLowerCase()}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 pt-1">
                                {savedItem ? (
                                  <button
                                    type="button"
                                    disabled={isPinning}
                                    onClick={() => void handleDeleteVisionItem(savedItem)}
                                    title="remove imported pin from vision board"
                                    className="flex-1 px-2.5 py-1.5 text-[11px] font-medium border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E] disabled:opacity-50 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>{isPinning ? 'removing...' : 'remove'}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPinning || alreadyPinned}
                                    onClick={() => void handleQuickPinToBoard(pin)}
                                    className="flex-1 px-2.5 py-1.5 text-[11px] font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:bg-[#E8E8EA] disabled:text-[#52525B] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                                  >
                                    {alreadyPinned ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>on board</span>
                                      </>
                                    ) : isPinning ? (
                                      <span>pinning...</span>
                                    ) : (
                                      <>
                                        <Plus className="w-3 h-3" />
                                        <span>add to board</span>
                                      </>
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleLoadPinIntoForm(pin)}
                                  title="edit caption & category before pinning"
                                  className="px-2 py-1.5 text-[11px] border border-[#D4D4D8] bg-white text-[#52525B] hover:text-[#1C1C1E] hover:border-[#1C1C1E] cursor-pointer"
                                >
                                  edit
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {pinsBookmark && (
                      <div className="text-center pt-2">
                        <button
                          type="button"
                          disabled={loadingPins}
                          onClick={() => void loadPinterestData(selectedBoardId, pinsBookmark)}
                          className="px-5 py-2 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] disabled:opacity-40 cursor-pointer"
                        >
                          {loadingPins ? 'loading...' : 'load more pins'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {visionItems.length === 0 ? (
            <div className="bg-white border border-[#E8E8EA] p-14 text-center space-y-1.5">
              <p className="font-serif italic text-2xl text-[#1C1C1E]">your vision board is quiet</p>
              <p className="text-xs text-[#71717A]">
                pin affirmations, image links, or pinterest pins that anchor your dream reality.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visionItems.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-[#E8E8EA] flex flex-col justify-between group"
                >
                  {item.imageUrl ? (
                    <div className="p-3 pb-0">
                      <FeatherImage
                        src={item.imageUrl}
                        alt={item.caption}
                        aspectClass="aspect-[4/3]"
                        feathered
                      />
                    </div>
                  ) : (
                    <div className="p-8 bg-gradient-to-b from-[#FFFFFF] to-[#F2F2F3] border-b border-[#F2F2F3] min-h-[160px] flex items-center justify-center text-center">
                      <p className="font-serif italic text-xl text-[#1C1C1E] leading-snug">
                        “{item.intention}”
                      </p>
                    </div>
                  )}
                  <div className="p-5 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-[#71717A]">{item.category}</p>
                      <h3 className="font-serif text-xl text-[#1C1C1E]">{item.caption}</h3>
                      {item.imageUrl && (
                        <p className="text-xs text-[#52525B] leading-relaxed">{item.intention}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={pinningId === item.id}
                      onClick={() => void handleDeleteVisionItem(item)}
                      aria-label={`delete ${item.caption}`}
                      title="delete from vision board"
                      className="p-1.5 text-[#A1A1AA] hover:text-[#1C1C1E] disabled:opacity-40 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={() => setLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
          aria-label="journal photo preview"
        >
          <div
            className="relative max-w-3xl w-full bg-white p-3 border border-[#E8E8EA]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="close photo preview"
              className="absolute top-5 right-5 p-2 bg-white/95 border border-[#E8E8EA] text-[#1C1C1E] hover:bg-[#1C1C1E] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxSrc}
              alt="journal photo"
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain grayscale bg-[#FAFAFA]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
