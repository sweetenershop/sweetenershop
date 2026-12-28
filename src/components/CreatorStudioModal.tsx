import { useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, Plus, RefreshCw, ShieldAlert, Trash2, Upload, UserCheck, UserX, X } from 'lucide-react';
import {
  computeListenLeaderboard,
  extractYouTubeId,
  FIELD_LIMITS,
  formatMonthKeyLabel,
  getCurrentMonthKey,
  getOrderRefCode,
  isCreatorProfile,
  isFreePackageTier,
  isValidOptionalYouTubeUrl,
  isValidPayPalUrl,
  isValidSafeUrl,
  MODERATION_REASON_LABELS,
  normalizePayPalMeUrl,
  slugify,
  SUBLIMINAL_CATEGORIES,
  type CommunityResult,
  type CreatorRequest,
  type CreatorRequestStatus,
  type CustomRequest,
  type ModeratedUser,
  type ModeratedUserStatus,
  type ModerationReport,
  type MonthlyWinner,
  type PublicProfile,
  type RequestStatus,
  type ShopPayPalSettings,
  type Subliminal,
  type SubliminalCategory,
} from '../types';

interface CreatorStudioModalProps {
  open: boolean;
  onClose: () => void;
  initialSubliminalToEdit: Subliminal | null;
  subliminals: Subliminal[];
  hasCloudSubliminals: boolean;
  allRequests: CustomRequest[];
  allResults: CommunityResult[];
  moderationReports: ModerationReport[];
  moderatedUsers: ModeratedUser[];
  profilesByUid: Record<string, PublicProfile>;
  monthlyWinners?: MonthlyWinner[];
  onAwardMonthlyWinner?: (payload: { monthKey: string; winnerUid: string }) => Promise<void>;
  onDeleteMonthlyWinner?: (monthKey: string) => Promise<void>;
  paypalSettings: ShopPayPalSettings;
  onSavePayPalSettings: (next: ShopPayPalSettings) => Promise<void>;
  onPublishStarterCatalog: () => Promise<void>;
  onSyncYouTubeUploads?: () => Promise<void>;
  youtubeUploadsCount?: number;
  unsyncedYouTubeCount?: number;
  youtubeSyncing?: boolean;
  onSaveSubliminal: (
    payload: Omit<Subliminal, 'createdAt' | 'updatedAt'>,
    isExistingInCloud: boolean,
  ) => Promise<void>;
  onDeleteSubliminal: (id: string) => Promise<void>;
  onUpdateRequestAdmin: (
    requestId: string,
    payload: {
      status: RequestStatus;
      creatorNote: string;
      deliveryUrl: string;
      paymentVerified: boolean;
    },
  ) => Promise<void>;
  onToggleResultApproved: (resultId: string, approved: boolean) => Promise<void>;
  onDeleteResult: (resultId: string) => Promise<void>;
  onResolveModerationReport: (
    report: ModerationReport,
    action: 'dismiss' | 'remove_content' | 'suspend_user' | 'remove_user',
  ) => Promise<void>;
  onRestrictUserManual: (
    targetUid: string,
    status: ModeratedUserStatus,
    reason: string,
  ) => Promise<void>;
  onReinstateUser: (userId: string) => Promise<void>;
  creatorRequests?: CreatorRequest[];
  onUpdateCreatorRequestStatus?: (
    requestId: string,
    status: CreatorRequestStatus,
  ) => Promise<void>;
  onDeleteCreatorRequest?: (requestId: string) => Promise<void>;
  cloudSubliminalIds: Set<string>;
}

type StudioTab = 'library' | 'requests' | 'creators' | 'results' | 'moderation';

const REQUEST_STATUSES: RequestStatus[] = [
  'pending',
  'scripting',
  'layering',
  'delivered',
  'cancelled',
];

const DEFAULT_THUMBNAILS = [
  '/src/assets/images/sub_waist_silk_1798045308639.jpg',
  '/src/assets/images/sub_nose_sculpt_1798045308047.jpg',
  '/src/assets/images/sub_eyes_doll_1798045309456.jpg',
  '/src/assets/images/sub_booster_water_1798045309657.jpg',
];

export function CreatorStudioModal({
  open,
  onClose,
  initialSubliminalToEdit,
  subliminals,
  hasCloudSubliminals,
  allRequests,
  allResults,
  moderationReports,
  moderatedUsers,
  profilesByUid,
  monthlyWinners = [],
  onAwardMonthlyWinner,
  onDeleteMonthlyWinner,
  paypalSettings,
  onSavePayPalSettings,
  onPublishStarterCatalog,
  onSyncYouTubeUploads,
  youtubeUploadsCount = 0,
  unsyncedYouTubeCount = 0,
  youtubeSyncing = false,
  onSaveSubliminal,
  onDeleteSubliminal,
  onUpdateRequestAdmin,
  onToggleResultApproved,
  onDeleteResult,
  onResolveModerationReport,
  onRestrictUserManual,
  onReinstateUser,
  creatorRequests = [],
  onUpdateCreatorRequestStatus,
  onDeleteCreatorRequest,
  cloudSubliminalIds,
}: CreatorStudioModalProps) {
  const [tab, setTab] = useState<StudioTab>('library');
  const [reportFilter, setReportFilter] = useState<'open' | 'all'>('open');
  const [manualUserUid, setManualUserUid] = useState('');
  const [manualStatus, setManualStatus] = useState<ModeratedUserStatus>('suspended');
  const [manualReason, setManualReason] = useState('');
  const [submittingManual, setSubmittingManual] = useState(false);
  const [prizeMonthKey, setPrizeMonthKey] = useState(() => getCurrentMonthKey());
  const [prizeWinnerUid, setPrizeWinnerUid] = useState('');
  const [awardingPrize, setAwardingPrize] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SubliminalCategory>('face');
  const [durationLabel, setDurationLabel] = useState('2:05');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState(DEFAULT_THUMBNAILS[0]);
  const [tagline, setTagline] = useState('');
  const [audioNote, setAudioNote] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [affirmationsText, setAffirmationsText] = useState('');
  const [featured, setFeatured] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [paypalMeInput, setPaypalMeInput] = useState(paypalSettings.paypalMeUrl);
  const [singleFocusUrl, setSingleFocusUrl] = useState(paypalSettings.singleFocusUrl);
  const [whisperedSoloUrl, setWhisperedSoloUrl] = useState(paypalSettings.whisperedSoloUrl);
  const [deluxeBundleUrl, setDeluxeBundleUrl] = useState(paypalSettings.deluxeBundleUrl);
  const [showTierOverrides, setShowTierOverrides] = useState(false);
  const [paypalError, setPaypalError] = useState('');
  const [savingPayPal, setSavingPayPal] = useState(false);

  const [requestDrafts, setRequestDrafts] = useState<
    Record<
      string,
      {
        status: RequestStatus;
        creatorNote: string;
        deliveryUrl: string;
        paymentVerified: boolean;
      }
    >
  >({});

  useEffect(() => {
    setPaypalMeInput(paypalSettings.paypalMeUrl);
    setSingleFocusUrl(paypalSettings.singleFocusUrl);
    setWhisperedSoloUrl(paypalSettings.whisperedSoloUrl);
    setDeluxeBundleUrl(paypalSettings.deluxeBundleUrl);
  }, [paypalSettings]);

  useEffect(() => {
    if (!open) return;
    if (initialSubliminalToEdit) {
      setTab('library');
      loadIntoForm(initialSubliminalToEdit);
    }
  }, [open, initialSubliminalToEdit]);

  useEffect(() => {
    const next: Record<
      string,
      {
        status: RequestStatus;
        creatorNote: string;
        deliveryUrl: string;
        paymentVerified: boolean;
      }
    > = {};
    allRequests.forEach((req) => {
      next[req.id] = {
        status: req.status,
        creatorNote: req.creatorNote,
        deliveryUrl: req.deliveryUrl,
        paymentVerified: req.paymentVerified === true,
      };
    });
    setRequestDrafts(next);
  }, [allRequests]);

  if (!open) return null;

  async function handleSavePayPal(event: React.FormEvent) {
    event.preventDefault();
    setPaypalError('');
    const normalizedMe = paypalMeInput.trim() ? normalizePayPalMeUrl(paypalMeInput) : '';
    if (paypalMeInput.trim() && !normalizedMe) {
      setPaypalError('enter a paypal.me username or https://paypal.me/... link.');
      return;
    }
    const cleanSingle = singleFocusUrl.trim();
    const cleanWhispered = whisperedSoloUrl.trim();
    const cleanDeluxe = deluxeBundleUrl.trim();
    if (
      !isValidPayPalUrl(cleanSingle) ||
      !isValidPayPalUrl(cleanWhispered) ||
      !isValidPayPalUrl(cleanDeluxe)
    ) {
      setPaypalError('optional tier links must start with https://paypal.me/ or https://www.paypal.com/');
      return;
    }
    setSavingPayPal(true);
    try {
      await onSavePayPalSettings({
        paypalMeUrl: normalizedMe,
        singleFocusUrl: cleanSingle,
        whisperedSoloUrl: cleanWhispered,
        deluxeBundleUrl: cleanDeluxe,
      });
    } finally {
      setSavingPayPal(false);
    }
  }

  function loadIntoForm(item: Subliminal) {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setDurationLabel(item.durationLabel);
    setYoutubeUrl(item.youtubeUrl);
    setThumbnailUrl(item.thumbnailUrl);
    setTagline(item.tagline);
    setAudioNote(item.audioNote);
    setBenefitsText(item.benefits.join('\n'));
    setAffirmationsText(item.affirmations.join('\n'));
    setFeatured(item.featured);
    setFormError('');
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setCategory('face');
    setDurationLabel('2:05');
    setYoutubeUrl('');
    setThumbnailUrl(DEFAULT_THUMBNAILS[0]);
    setTagline('');
    setAudioNote('');
    setBenefitsText('');
    setAffirmationsText('');
    setFeatured(true);
    setFormError('');
  }

  async function handleSaveTrack(event: React.FormEvent) {
    event.preventDefault();
    setFormError('');

    const cleanTitle = title.trim();
    const cleanUrl = youtubeUrl.trim();
    const cleanThumb = thumbnailUrl.trim();
    const benefits = benefitsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.maxBenefits);
    const affirmations = affirmationsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.maxAffirmations);

    if (!cleanTitle) {
      setFormError('please enter a track title.');
      return;
    }
    if (cleanUrl && !isValidSafeUrl(cleanUrl)) {
      setFormError('youtube url must start with https://');
      return;
    }
    if (!cleanThumb || !isValidSafeUrl(cleanThumb)) {
      setFormError('please provide a valid https:// or local artwork thumbnail url.');
      return;
    }
    if (benefits.length === 0 || affirmations.length === 0) {
      setFormError('please add at least one benefit and one affirmation (one per line).');
      return;
    }

    const ytId = extractYouTubeId(cleanUrl);
    const id = editingId || slugify(cleanTitle);
    const isExisting = cloudSubliminalIds.has(id);

    setSaving(true);
    try {
      await onSaveSubliminal(
        {
          id,
          title: cleanTitle.slice(0, FIELD_LIMITS.subliminalTitle),
          slug: slugify(cleanTitle),
          category,
          durationLabel: durationLabel.trim().slice(0, FIELD_LIMITS.durationLabel) || '2:00',
          youtubeUrl: cleanUrl.slice(0, FIELD_LIMITS.youtubeUrl),
          youtubeId: ytId.slice(0, FIELD_LIMITS.youtubeId),
          thumbnailUrl: cleanThumb.slice(0, FIELD_LIMITS.thumbnailUrl),
          tagline: (tagline.trim() || benefits[0]).slice(0, FIELD_LIMITS.tagline),
          audioNote: audioNote.trim().slice(0, FIELD_LIMITS.audioNote),
          benefits,
          affirmations,
          featured,
        },
        isExisting,
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1C1E]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="creator studio"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAFAFA] border border-[#E8E8EA] w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-[#E8E8EA] flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <h2 className="font-serif text-2xl text-[#1C1C1E]">creator studio</h2>
            <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] overflow-x-auto max-w-full">
              {(['library', 'requests', 'creators', 'results', 'moderation'] as StudioTab[]).map((t) => {
                const badgeCount =
                  t === 'moderation'
                    ? moderationReports.filter((r) => r.status === 'open').length
                    : t === 'creators'
                      ? creatorRequests.filter((r) => r.status === 'requested').length
                      : 0;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tab === t
                        ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                        : 'text-[#71717A] hover:text-[#1C1C1E]'
                    }`}
                  >
                    {badgeCount > 0 ? `${t} (${badgeCount})` : t}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close creator studio"
            className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 flex-1">
          {tab === 'library' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#1C1C1E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-[#1C1C1E]">
                    {hasCloudSubliminals
                      ? 'new @sweetenershops youtube uploads automatically appear in the library.'
                      : 'your verified @sweetenershops tracks are ready to publish to cloud storage.'}
                  </p>
                  <p className="text-[11px] text-[#71717A] tabular-nums">
                    {youtubeUploadsCount > 0
                      ? `${youtubeUploadsCount} recent youtube uploads detected${unsyncedYouTubeCount > 0 ? ` · ${unsyncedYouTubeCount} ready to save to cloud` : ' · all synced'}`
                      : 'checking @sweetenershops channel uploads automatically.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onSyncYouTubeUploads && (
                    <button
                      type="button"
                      onClick={() => void onSyncYouTubeUploads()}
                      disabled={youtubeSyncing}
                      className="px-4 py-2 text-xs border border-[#1C1C1E] bg-white text-[#1C1C1E] hover:bg-[#F2F2F3] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${youtubeSyncing ? 'animate-spin' : ''}`} />
                      <span>{youtubeSyncing ? 'syncing youtube...' : 'sync youtube uploads'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onPublishStarterCatalog()}
                    className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{hasCloudSubliminals ? 'sync latest catalog' : 'publish catalog'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#71717A]">catalog ({subliminals.length})</p>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs text-[#1C1C1E] inline-flex items-center gap-1 underline underline-offset-4 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>new track</span>
                    </button>
                  </div>
                  <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
                    {subliminals.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => loadIntoForm(item)}
                          className="text-left min-w-0 flex-1 cursor-pointer hover:opacity-70"
                        >
                          <p className="text-sm text-[#1C1C1E] truncate">{item.title}</p>
                          <p className="text-[11px] text-[#71717A]">
                            {item.category} · {item.youtubeId ? 'video linked' : 'no embed id'}
                          </p>
                        </button>
                        {cloudSubliminalIds.has(item.id) && (
                          <button
                            type="button"
                            onClick={() => void onDeleteSubliminal(item.id)}
                            aria-label={`delete ${item.title}`}
                            className="p-1.5 text-[#A1A1AA] hover:text-[#1C1C1E] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleSaveTrack}
                  className="lg:col-span-7 bg-white border border-[#E8E8EA] p-5 space-y-4"
                >
                  <p className="font-serif text-xl text-[#1C1C1E]">
                    {editingId ? 'edit subliminal' : 'add subliminal'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-[#52525B]">title</span>
                      <input
                        type="text"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={FIELD_LIMITS.subliminalTitle}
                        required
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-xs text-[#52525B]">category</span>
                        <select
                          value={category}
                          onChange={(event) =>
                            setCategory(event.target.value as SubliminalCategory)
                          }
                          className="w-full px-2 py-2 text-xs border border-[#D4D4D8] bg-white outline-none"
                        >
                          {SUBLIMINAL_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs text-[#52525B]">duration</span>
                        <input
                          type="text"
                          value={durationLabel}
                          onChange={(event) => setDurationLabel(event.target.value)}
                          maxLength={FIELD_LIMITS.durationLabel}
                          placeholder="2:03"
                          className="w-full px-2 py-2 text-xs border border-[#D4D4D8] outline-none tabular-nums"
                        />
                      </label>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">
                      youtube video url or 11-char id (activates embedded player)
                    </span>
                    <input
                      type="text"
                      value={youtubeUrl}
                      onChange={(event) => setYoutubeUrl(event.target.value)}
                      maxLength={FIELD_LIMITS.youtubeUrl}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                    {youtubeUrl && (
                      <span className="text-[11px] text-[#71717A]">
                        detected id:{' '}
                        {extractYouTubeId(youtubeUrl) || 'none (will link out directly)'}
                      </span>
                    )}
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">thumbnail image url</span>
                    <input
                      type="text"
                      value={thumbnailUrl}
                      onChange={(event) => setThumbnailUrl(event.target.value)}
                      maxLength={FIELD_LIMITS.thumbnailUrl}
                      required
                      className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">short tagline</span>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(event) => setTagline(event.target.value)}
                      maxLength={FIELD_LIMITS.tagline}
                      className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">benefits (one per line)</span>
                    <textarea
                      value={benefitsText}
                      onChange={(event) => setBenefitsText(event.target.value)}
                      rows={4}
                      required
                      className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none resize-y"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">affirmations (one per line)</span>
                    <textarea
                      value={affirmationsText}
                      onChange={(event) => setAffirmationsText(event.target.value)}
                      rows={5}
                      required
                      className="w-full px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none resize-y"
                    />
                  </label>

                  <label className="flex items-center gap-2 text-xs text-[#52525B]">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(event) => setFeatured(event.target.checked)}
                    />
                    <span>featured release</span>
                  </label>

                  {formError && (
                    <p className="text-xs text-[#1C1C1E] bg-[#F2F2F3] border border-[#1C1C1E] px-3 py-2">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2 text-xs border border-[#E8E8EA] text-[#52525B] cursor-pointer"
                    >
                      clear
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 cursor-pointer"
                    >
                      {saving ? 'saving...' : 'save subliminal'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="space-y-5">
              {onAwardMonthlyWinner && (() => {
                const { topThree } = computeListenLeaderboard(profilesByUid);
                const defaultWinnerUid = prizeWinnerUid || topThree[0]?.uid || '';
                const existingForMonth = monthlyWinners.find((w) => w.monthKey === prizeMonthKey);
                return (
                  <div className="bg-white border border-[#1C1C1E] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#1C1C1E]">
                          monthly top listener prize (free express subliminal)
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          award the #1 listener at the end of each month one free express track
                          ($10 value).
                        </p>
                      </div>
                      {topThree[0] && (
                        <span className="text-[11px] text-[#52525B] tabular-nums">
                          current #1:{' '}
                          <strong className="text-[#1C1C1E]">
                            @{topThree[0].profile.handle || topThree[0].profile.displayName}
                          </strong>{' '}
                          ({topThree[0].totalListens} listens)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="month"
                        value={prizeMonthKey}
                        onChange={(event) => setPrizeMonthKey(event.target.value)}
                        className="px-3 py-2 text-xs border border-[#D4D4D8] bg-white outline-none"
                      />
                      <select
                        value={defaultWinnerUid}
                        onChange={(event) => setPrizeWinnerUid(event.target.value)}
                        className="flex-1 px-3 py-2 text-xs border border-[#D4D4D8] bg-white outline-none"
                      >
                        {topThree.length === 0 &&
                          Object.values(profilesByUid).every(
                            (p) => !p || p.deactivated || isCreatorProfile(p),
                          ) && <option value="">no eligible listeners yet</option>}
                        {topThree.map((entry) => (
                          <option key={entry.uid} value={entry.uid}>
                            #{entry.rank} — @{entry.profile.handle || entry.profile.displayName} (
                            {entry.totalListens} listens)
                          </option>
                        ))}
                        {Object.entries(profilesByUid)
                          .filter(
                            ([id, p]) =>
                              !p.deactivated &&
                              !isCreatorProfile(p) &&
                              !topThree.some((entry) => entry.uid === id),
                          )
                          .map(([id, p]) => (
                            <option key={id} value={id}>
                              @{p.handle || p.displayName} ({p.totalListens ?? 0} listens)
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={
                          awardingPrize ||
                          !defaultWinnerUid ||
                          !/^\d{4}-(0[1-9]|1[0-2])$/.test(prizeMonthKey) ||
                          Boolean(existingForMonth?.redeemed)
                        }
                        onClick={async () => {
                          setAwardingPrize(true);
                          try {
                            await onAwardMonthlyWinner({
                              monthKey: prizeMonthKey,
                              winnerUid: defaultWinnerUid,
                            });
                          } finally {
                            setAwardingPrize(false);
                          }
                        }}
                        className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                      >
                        {awardingPrize
                          ? 'awarding...'
                          : existingForMonth?.redeemed
                            ? 'already redeemed'
                            : existingForMonth
                              ? 'update winner'
                              : 'award free express'}
                      </button>
                    </div>

                    {monthlyWinners.length > 0 && (
                      <div className="border-t border-[#F2F2F3] pt-3 divide-y divide-[#F2F2F3]">
                        {monthlyWinners.map((w) => (
                          <div
                            key={w.monthKey}
                            className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-medium text-[#1C1C1E]">
                                {formatMonthKeyLabel(w.monthKey)}
                              </span>
                              <span aria-hidden="true" className="text-[#A1A1AA]">
                                ·
                              </span>
                              <span className="text-[#52525B] truncate">
                                @{w.winnerHandle || w.winnerDisplayName} ({w.totalListens} listens)
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span
                                className={
                                  w.redeemed ? 'text-[#1C1C1E] font-medium' : 'text-[#71717A]'
                                }
                              >
                                {w.redeemed ? 'prize claimed' : 'unclaimed'}
                              </span>
                              {!w.redeemed && onDeleteMonthlyWinner && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteMonthlyWinner(w.monthKey)}
                                  className="text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                                  aria-label={`remove ${w.monthKey} winner`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <form
                onSubmit={handleSavePayPal}
                className="bg-white border border-[#1C1C1E] p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#1C1C1E]">paypal checkout links</p>
                    <p className="text-[11px] text-[#71717A]">
                      paste your paypal.me username or link — paid tiers automatically pre-fill $5,
                      $10, or $15 usd.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTierOverrides((v) => !v)}
                    className="text-[11px] text-[#52525B] underline underline-offset-4 hover:text-[#1C1C1E] cursor-pointer whitespace-nowrap"
                  >
                    {showTierOverrides ? 'hide custom button links' : 'optional paypal button links'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={paypalMeInput}
                    onChange={(event) => setPaypalMeInput(event.target.value)}
                    maxLength={FIELD_LIMITS.paypalUrl}
                    placeholder="https://paypal.me/yourusername (or just yourusername)"
                    className="flex-1 px-3 py-2 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingPayPal}
                    className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {savingPayPal ? 'saving...' : 'save paypal link'}
                  </button>
                </div>

                {showTierOverrides && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#F2F2F3]">
                    <input
                      type="url"
                      value={singleFocusUrl}
                      onChange={(event) => setSingleFocusUrl(event.target.value)}
                      maxLength={FIELD_LIMITS.paypalUrl}
                      placeholder="standard ($5) button url"
                      className="px-3 py-1.5 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                    <input
                      type="url"
                      value={whisperedSoloUrl}
                      onChange={(event) => setWhisperedSoloUrl(event.target.value)}
                      maxLength={FIELD_LIMITS.paypalUrl}
                      placeholder="express ($10) button url"
                      className="px-3 py-1.5 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                    <input
                      type="url"
                      value={deluxeBundleUrl}
                      onChange={(event) => setDeluxeBundleUrl(event.target.value)}
                      maxLength={FIELD_LIMITS.paypalUrl}
                      placeholder="deluxe ($15) button url"
                      className="px-3 py-1.5 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                  </div>
                )}

                {paypalError && <p className="text-xs text-[#1C1C1E]">{paypalError}</p>}
              </form>

              {allRequests.length === 0 ? (
                <p className="text-sm text-[#71717A] text-center py-12">
                  no custom subliminal requests submitted yet.
                </p>
              ) : (
                allRequests.map((req) => {
                  const draft = requestDrafts[req.id] || {
                    status: req.status,
                    creatorNote: req.creatorNote,
                    deliveryUrl: req.deliveryUrl,
                    paymentVerified: req.paymentVerified === true,
                  };
                  const isFree = isFreePackageTier(req.packageTier);
                  const isPrize = req.isPrizeRedemption === true;
                  const isPaid = draft.paymentVerified;
                  const refCode = getOrderRefCode(req.id);
                  const note = req.paymentReference || '';
                  const paymentLabel = isPrize
                    ? `monthly prize${req.rewardMonthKey ? ` (${formatMonthKeyLabel(req.rewardMonthKey)})` : ''} · free`
                    : isFree
                      ? 'free'
                      : isPaid
                        ? 'paid · confirmed'
                        : note
                          ? 'note submitted'
                          : 'awaiting payment';
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-[#E8E8EA] p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-[#71717A]">
                            {req.displayName} · {req.packageTier}
                            {isFree
                              ? ' · youtube upload · free'
                              : isPrize
                                ? ` · ${req.audioLayer} · ${req.perspective} · $0 (prize)`
                                : ` · ${req.audioLayer} · ${req.perspective} · $${req.priceUsd} · ${refCode}`}
                            {' · '}
                            <span
                              className={
                                isPaid || isPrize ? 'text-[#1C1C1E] font-medium' : 'text-[#71717A]'
                              }
                            >
                              {paymentLabel}
                            </span>
                          </p>
                          <h3 className="font-serif text-xl text-[#1C1C1E] mt-0.5">{req.topic}</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          {!isFree && !isPrize && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateRequestAdmin(req.id, {
                                  ...draft,
                                  paymentVerified: !draft.paymentVerified,
                                })
                              }
                              className={`px-3 py-1.5 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                                isPaid
                                  ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236]'
                                  : 'bg-white border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3]'
                              }`}
                            >
                              {isPaid ? 'paid (click to unmark)' : 'mark paid'}
                            </button>
                          )}
                          <select
                            value={draft.status}
                            onChange={(event) =>
                              setRequestDrafts((prev) => ({
                                ...prev,
                                [req.id]: { ...draft, status: event.target.value as RequestStatus },
                              }))
                            }
                            className="px-3 py-1.5 text-xs border border-[#D4D4D8] bg-white outline-none"
                          >
                            {REQUEST_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {!isFree && !isPrize && (
                        <p className="text-xs bg-[#F2F2F3] border border-[#E8E8EA] px-3 py-2 text-[#52525B]">
                          <span className="text-[#71717A]">paypal match note: </span>
                          {note ? (
                            <span className="text-[#1C1C1E] font-medium">{note}</span>
                          ) : (
                            <span>listener has not entered a paypal email or note yet.</span>
                          )}
                        </p>
                      )}
                      {req.details ? (
                        <p className="text-xs text-[#52525B] leading-relaxed">{req.details}</p>
                      ) : (
                        <p className="text-xs italic text-[#71717A]">
                          topic-only request (no custom affirmations) — for public youtube release.
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={draft.creatorNote}
                          onChange={(event) =>
                            setRequestDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, creatorNote: event.target.value },
                            }))
                          }
                          maxLength={FIELD_LIMITS.creatorNote}
                          placeholder="note for listener..."
                          className="px-3 py-2 text-xs border border-[#D4D4D8] outline-none"
                        />
                        <input
                          type="url"
                          value={draft.deliveryUrl}
                          onChange={(event) =>
                            setRequestDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, deliveryUrl: event.target.value },
                            }))
                          }
                          maxLength={FIELD_LIMITS.deliveryUrl}
                          placeholder={
                            isFree
                              ? 'youtube video url (https://...)'
                              : 'private delivery url (https://...)'
                          }
                          className="px-3 py-2 text-xs border border-[#D4D4D8] outline-none"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void onUpdateRequestAdmin(req.id, draft)}
                          className="px-4 py-1.5 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
                        >
                          update status
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'results' && (
            <div className="space-y-3">
              {allResults.length === 0 ? (
                <p className="text-sm text-[#71717A] text-center py-12">
                  no community results shared yet.
                </p>
              ) : (
                allResults.map((res) => (
                  <div
                    key={res.id}
                    className="bg-white border border-[#E8E8EA] p-4 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#71717A]">
                        {res.alias} · {res.subliminalTitle} · {res.timeframe} ·{' '}
                        {res.approved ? 'visible' : 'hidden'}
                      </p>
                      <p className="text-sm text-[#1C1C1E]">{res.story}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onToggleResultApproved(res.id, !res.approved)}
                        className="px-3 py-1.5 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {res.approved ? (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>hide</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>show</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteResult(res.id)}
                        aria-label="delete result"
                        className="p-1.5 text-[#A1A1AA] hover:text-[#1C1C1E] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-8">
              {/* Moderation Queue */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#1C1C1E]" />
                    <h3 className="font-serif text-xl text-[#1C1C1E]">
                      flagged &amp; reported messages
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] w-fit">
                    {(['open', 'all'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setReportFilter(mode)}
                        className={`px-3 py-1 text-xs transition-colors cursor-pointer ${
                          reportFilter === mode
                            ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                            : 'text-[#71717A] hover:text-[#1C1C1E]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const visibleReports =
                    reportFilter === 'open'
                      ? moderationReports.filter((r) => r.status === 'open')
                      : moderationReports;
                  if (visibleReports.length === 0) {
                    return (
                      <div className="bg-white border border-[#E8E8EA] p-8 text-center">
                        <p className="text-sm text-[#71717A]">
                          {reportFilter === 'open'
                            ? 'no open reports or flagged messages right now.'
                            : 'no moderation history yet.'}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-3">
                      {visibleReports.map((rep) => {
                        const targetLabel =
                          rep.targetType === 'direct_message'
                            ? 'direct message'
                            : rep.targetType === 'reply'
                              ? 'feed reply'
                              : 'feed post';
                        const sourceLabel =
                          rep.source === 'auto_filter' ? 'auto-blocked' : 'user report';
                        return (
                          <div
                            key={rep.id}
                            className="bg-white border border-[#E8E8EA] p-4 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="space-y-0.5 text-xs">
                                <p className="text-[#71717A]">
                                  {sourceLabel} · {targetLabel} ·{' '}
                                  <span className="text-[#1C1C1E] font-medium">
                                    {MODERATION_REASON_LABELS[rep.reason]}
                                  </span>{' '}
                                  · status: {rep.status.replace('_', ' ')}
                                </p>
                                <p className="text-[#52525B]">
                                  author:{' '}
                                  <span className="text-[#1C1C1E] font-medium">
                                    {rep.targetAuthorLabel || rep.targetAuthorId}
                                  </span>
                                  {rep.source === 'user_report' && rep.reporterLabel && (
                                    <> · reported by {rep.reporterLabel}</>
                                  )}
                                </p>
                              </div>
                            </div>

                            <p className="text-xs bg-[#F2F2F3] border border-[#E8E8EA] p-3 text-[#1C1C1E] whitespace-pre-wrap">
                              {rep.contentSnapshot}
                            </p>

                            {rep.note && (
                              <p className="text-xs text-[#52525B]">
                                <span className="text-[#71717A]">reporter note: </span>
                                {rep.note}
                              </p>
                            )}

                            {rep.status === 'open' && (
                              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => void onResolveModerationReport(rep, 'dismiss')}
                                  className="px-3 py-1.5 text-xs border border-[#D4D4D8] text-[#52525B] hover:text-[#1C1C1E] hover:border-[#1C1C1E] cursor-pointer"
                                >
                                  dismiss
                                </button>
                                {rep.source === 'user_report' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void onResolveModerationReport(rep, 'remove_content')
                                    }
                                    className="px-3 py-1.5 text-xs border border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3] cursor-pointer"
                                  >
                                    remove {targetLabel}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onResolveModerationReport(rep, 'suspend_user')
                                  }
                                  className="px-3 py-1.5 text-xs border border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#F2F2F3] cursor-pointer"
                                >
                                  suspend user
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onResolveModerationReport(rep, 'remove_user')
                                  }
                                  className="px-3 py-1.5 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
                                >
                                  remove user
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </section>

              {/* Restricted Users Directory & Manual Enforcement */}
              <section className="space-y-4 pt-4 border-t border-[#E8E8EA]">
                <div className="flex items-center gap-2">
                  <UserX className="w-4 h-4 text-[#1C1C1E]" />
                  <h3 className="font-serif text-xl text-[#1C1C1E]">restricted users</h3>
                </div>

                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (!manualUserUid || !manualReason.trim() || submittingManual) return;
                    setSubmittingManual(true);
                    try {
                      await onRestrictUserManual(
                        manualUserUid,
                        manualStatus,
                        manualReason.trim().slice(0, FIELD_LIMITS.moderationReason),
                      );
                      setManualUserUid('');
                      setManualReason('');
                    } finally {
                      setSubmittingManual(false);
                    }
                  }}
                  className="bg-white border border-[#E8E8EA] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <select
                    value={manualUserUid}
                    onChange={(event) => setManualUserUid(event.target.value)}
                    className="sm:col-span-4 px-3 py-2 text-xs border border-[#D4D4D8] bg-white outline-none"
                    required
                  >
                    <option value="">select listener account...</option>
                    {Object.values(profilesByUid).map((prof) => (
                      <option key={prof.ownerId} value={prof.ownerId}>
                        @{prof.handle} ({prof.displayName})
                      </option>
                    ))}
                  </select>
                  <select
                    value={manualStatus}
                    onChange={(event) =>
                      setManualStatus(event.target.value as ModeratedUserStatus)
                    }
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D4D4D8] bg-white outline-none"
                  >
                    <option value="suspended">suspend</option>
                    <option value="removed">remove</option>
                  </select>
                  <input
                    type="text"
                    value={manualReason}
                    onChange={(event) => setManualReason(event.target.value)}
                    maxLength={FIELD_LIMITS.moderationReason}
                    placeholder="reason shown to user..."
                    required
                    className="sm:col-span-4 px-3 py-2 text-xs border border-[#D4D4D8] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingManual}
                    className="sm:col-span-2 px-3 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    {submittingManual ? 'saving...' : 'apply'}
                  </button>
                </form>

                {moderatedUsers.length === 0 ? (
                  <p className="text-xs text-[#71717A]">no restricted users right now.</p>
                ) : (
                  <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
                    {moderatedUsers.map((entry) => {
                      const prof = profilesByUid[entry.ownerId];
                      return (
                        <div
                          key={entry.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 text-xs">
                            <p className="font-medium text-[#1C1C1E]">
                              {prof ? `@${prof.handle} (${prof.displayName})` : entry.ownerId} ·{' '}
                              <span className="text-[#71717A]">{entry.status}</span>
                            </p>
                            <p className="text-[#52525B]">{entry.reason}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onReinstateUser(entry.id)}
                            className="px-3 py-1.5 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center whitespace-nowrap"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>reinstate</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'creators' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-serif text-2xl text-[#1C1C1E]">
                  requested subliminal creators
                </h3>
                <p className="text-xs text-[#52525B]">
                  sorted by community upvotes so you can see which youtube subliminal creators have
                  the most demand.
                </p>
              </div>

              {creatorRequests.length === 0 ? (
                <div className="bg-white border border-[#E8E8EA] p-10 text-center space-y-1">
                  <p className="font-serif italic text-2xl text-[#1C1C1E]">no creator requests yet</p>
                  <p className="text-xs text-[#71717A]">
                    when members click “request a creator” in the library, they’ll appear here with
                    vote counts.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
                  {[...creatorRequests]
                    .sort((a, b) => {
                      const voteDiff = (b.votesCount || 0) - (a.votesCount || 0);
                      if (voteDiff !== 0) return voteDiff;
                      return (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0);
                    })
                    .map((req) => {
                      const requester = profilesByUid[req.ownerId];
                      return (
                        <div
                          key={req.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-serif text-xl text-[#1C1C1E]">
                                {req.creatorName}
                              </span>
                              {req.youtubeHandle && (
                                <span className="text-xs text-[#71717A]">{req.youtubeHandle}</span>
                              )}
                              <span className="text-xs font-medium text-[#1C1C1E] tabular-nums">
                                · {req.votesCount || 0}{' '}
                                {(req.votesCount || 0) === 1 ? 'vote' : 'votes'}
                              </span>
                            </div>
                            {req.note && (
                              <p className="text-xs text-[#52525B] leading-relaxed">{req.note}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#71717A]">
                              <span>
                                requested by{' '}
                                {requester ? `@${requester.handle}` : 'listener'}
                              </span>
                              {req.youtubeUrl && isValidOptionalYouTubeUrl(req.youtubeUrl) && (
                                <a
                                  href={req.youtubeUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 hover:text-[#1C1C1E]"
                                >
                                  <span>youtube channel</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {onUpdateCreatorRequestStatus && (
                              <select
                                value={req.status}
                                onChange={(event) =>
                                  void onUpdateCreatorRequestStatus(
                                    req.id,
                                    event.target.value as CreatorRequestStatus,
                                  )
                                }
                                aria-label={`status for ${req.creatorName}`}
                                className="px-2.5 py-1.5 text-xs bg-white border border-[#D4D4D8] text-[#1C1C1E] outline-none cursor-pointer"
                              >
                                <option value="requested">requested</option>
                                <option value="added">added</option>
                                <option value="declined">declined</option>
                              </select>
                            )}
                            {onDeleteCreatorRequest && (
                              <button
                                type="button"
                                onClick={() => void onDeleteCreatorRequest(req.id)}
                                aria-label={`delete request for ${req.creatorName}`}
                                className="p-1.5 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
