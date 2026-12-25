import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Pencil, Trash2, X } from 'lucide-react';
import {
  AUDIO_LAYERS,
  FIELD_LIMITS,
  formatMonthKeyLabel,
  getOrderRefCode,
  getPayPalCheckoutUrl,
  isFreePackageTier,
  isValidPayPalUrl,
  PACKAGE_OPTIONS,
  PERSPECTIVES,
  type AffirmationPerspective,
  type AudioLayer,
  type AudioLayerPreset,
  type CustomRequest,
  type MonthlyWinner,
  type PackageTier,
  type ShopPayPalSettings,
} from '../types';
import { FeatherImage } from './FeatherImage';

interface ShopViewProps {
  isSignedIn: boolean;
  defaultDisplayName: string;
  requests: CustomRequest[];
  loading: boolean;
  paypalSettings: ShopPayPalSettings;
  unredeemedPrize?: MonthlyWinner | null;
  onRequireSignIn: () => void;
  onCreateRequest: (payload: {
    displayName: string;
    topic: string;
    packageTier: PackageTier;
    priceUsd: number;
    audioLayer: AudioLayer;
    perspective: AffirmationPerspective;
    details: string;
    rewardMonthKey?: string;
    isPrizeRedemption?: boolean;
  }) => Promise<string | null>;
  onSavePaymentReference: (requestId: string, paymentReference: string) => Promise<void>;
  onUpdateRequest: (
    requestId: string,
    payload: {
      topic: string;
      audioLayer: AudioLayer;
      perspective: AffirmationPerspective;
      details: string;
    },
  ) => Promise<void>;
  onCancelRequest: (requestId: string) => Promise<void>;
  onDeleteRequest: (requestId: string) => Promise<void>;
  onCopySuccess: (message: string) => void;
}

const STATUS_LABEL: Record<CustomRequest['status'], string> = {
  pending: 'pending review',
  scripting: 'writing affirmations',
  layering: 'layering audio',
  delivered: 'delivered',
  cancelled: 'cancelled',
};

const AFFIRMATION_GUIDE: Record<
  AffirmationPerspective,
  { title: string; why: string; example: string; recommended: string }
> = {
  'i am': {
    title: 'i am (first person)',
    why: 'fits you if you are emotionally sensitive and are looking for affirmations that can rewrite your emotionally loaded thoughts (example: bad things always happen to me). you want to question your existing beliefs about yourself and to challenge negative internal narratives. these kinds of affirmations might spark openness to new possibilities inside you.',
    example: '"i am effortlessly radiant and completely at peace"',
    recommended: 'recommended for neutral to negative mindsets',
  },
  'you are': {
    title: 'you are (second person)',
    why: "fits you if you already have a certain steady and secure belief in yourself. you strongly believe in the unknown and all you need is a bit of reassurance that it isn't just you who sees and acknowledges your reality.",
    example: '"you are naturally magnetic, gentle, and glowing"',
    recommended: 'recommended for positive to neutral mindsets',
  },
  mixed: {
    title: 'mixed blend (both i am and you are)',
    why: 'fits you if your beliefs have deep roots in your childhood and have resulted in a guarded inner world. you have unhealthy patterns and you need the emotional safety that both affirmation types bring.',
    example: '"i am completely calm · you are already stepping into your glow"',
    recommended: 'recommended for deeply negative mindsets',
  },
};

export function ShopView({
  isSignedIn,
  defaultDisplayName,
  requests,
  loading,
  paypalSettings,
  unredeemedPrize = null,
  onRequireSignIn,
  onCreateRequest,
  onSavePaymentReference,
  onUpdateRequest,
  onCancelRequest,
  onDeleteRequest,
  onCopySuccess,
}: ShopViewProps) {
  const [selectedTier, setSelectedTier] = useState<PackageTier>(
    unredeemedPrize ? 'express' : 'standard',
  );
  const [claimingPrize, setClaimingPrize] = useState<boolean>(Boolean(unredeemedPrize));
  const [audioLayer, setAudioLayer] = useState<AudioLayerPreset>('brown noise');
  const [customAudioLayer, setCustomAudioLayer] = useState('');
  const [perspective, setPerspective] = useState<AffirmationPerspective>('i am');
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [topic, setTopic] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  const [submittedReceipt, setSubmittedReceipt] = useState<{
    topic: string;
    packageTier: PackageTier;
    priceUsd: number;
  } | null>(null);

  const [activeOrder, setActiveOrder] = useState<{
    requestId: string;
    topic: string;
    packageTier: PackageTier;
    priceUsd: number;
    refCode: string;
    paypalUrl: string;
  } | null>(null);
  const [activeNote, setActiveNote] = useState('');
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const activeOrderCardRef = useRef<HTMLDivElement | null>(null);
  const activeNoteInputRef = useRef<HTMLInputElement | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [inlineNoteDraft, setInlineNoteDraft] = useState('');

  const [editing, setEditing] = useState<CustomRequest | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editAudioLayer, setEditAudioLayer] = useState<AudioLayerPreset>('brown noise');
  const [editCustomAudioLayer, setEditCustomAudioLayer] = useState('');
  const [editPerspective, setEditPerspective] = useState<AffirmationPerspective>('i am');
  const [editDetails, setEditDetails] = useState('');

  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedMindset, setSelectedMindset] = useState<
    'positive' | 'neutral' | 'negative' | null
  >(null);
  const [triangleOpen, setTriangleOpen] = useState(false);

  const activePackage =
    PACKAGE_OPTIONS.find((pkg) => pkg.id === selectedTier) || PACKAGE_OPTIONS[0];
  const isFreeTier = isFreePackageTier(activePackage.id);
  const isClaimingPrize = Boolean(
    unredeemedPrize && claimingPrize && activePackage.id === 'express',
  );
  const effectivePriceUsd = isClaimingPrize ? 0 : activePackage.priceUsd;
  const activeTierPaypalUrl = isClaimingPrize
    ? ''
    : getPayPalCheckoutUrl(paypalSettings, activePackage.id, activePackage.priceUsd);

  useEffect(() => {
    if (!unredeemedPrize) {
      setClaimingPrize(false);
    }
  }, [unredeemedPrize]);

  useEffect(() => {
    if (!activeOrder) return;
    activeOrderCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    activeNoteInputRef.current?.focus({ preventScroll: true });
  }, [activeOrder?.requestId]);

  async function copyRefCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      onCopySuccess(`copied reference ${code}.`);
    } catch {
      onCopySuccess(`order reference: ${code}`);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorText('');

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    const nameClean = (displayName || defaultDisplayName || 'sweetener listener').trim();
    const topicClean = topic.trim();
    const detailsClean = isFreeTier ? '' : details.trim();
    const resolvedAudioLayer = isFreeTier
      ? 'brown noise'
      : audioLayer === 'other'
        ? customAudioLayer.trim()
        : audioLayer;

    if (!topicClean) {
      setErrorText('please enter a focus topic for your subliminal.');
      return;
    }
    if (!isFreeTier && audioLayer === 'other' && !resolvedAudioLayer) {
      setErrorText('please describe your preferred audio bed.');
      return;
    }
    if (!isFreeTier && !detailsClean) {
      setErrorText('please share a few positive goals or desires to include.');
      return;
    }

    if (!isFreeTier && !isClaimingPrize && activeTierPaypalUrl && isValidPayPalUrl(activeTierPaypalUrl)) {
      const link = document.createElement('a');
      link.href = activeTierPaypalUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }

    setSubmitting(true);
    try {
      const createdId = await onCreateRequest({
        displayName: nameClean.slice(0, FIELD_LIMITS.displayName),
        topic: topicClean.slice(0, FIELD_LIMITS.topic),
        packageTier: isClaimingPrize ? 'express' : activePackage.id,
        priceUsd: effectivePriceUsd,
        audioLayer: resolvedAudioLayer.slice(0, FIELD_LIMITS.audioLayer),
        perspective: isFreeTier ? 'i am' : perspective,
        details: detailsClean.slice(0, FIELD_LIMITS.details),
        ...(isClaimingPrize && unredeemedPrize
          ? { isPrizeRedemption: true, rewardMonthKey: unredeemedPrize.monthKey }
          : {}),
      });

      if (!createdId) {
        setErrorText('could not save your request right now. please try again.');
        return;
      }

      if (isFreeTier || isClaimingPrize) {
        setSubmittedReceipt({
          topic: topicClean,
          packageTier: isClaimingPrize ? 'express' : activePackage.id,
          priceUsd: 0,
        });
        if (isClaimingPrize) {
          setClaimingPrize(false);
        }
        setActiveOrder(null);
      } else {
        setSubmittedReceipt(null);
        setActiveOrder({
          requestId: createdId,
          topic: topicClean,
          packageTier: activePackage.id,
          priceUsd: activePackage.priceUsd,
          refCode: getOrderRefCode(createdId),
          paypalUrl: getPayPalCheckoutUrl(
            paypalSettings,
            activePackage.id,
            activePackage.priceUsd,
          ),
        });
        setActiveNote('');
      }
      setTopic('');
      setDetails('');
      setCustomAudioLayer('');
    } catch {
      setErrorText('could not save your request right now. please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveActiveNote(event: React.FormEvent) {
    event.preventDefault();
    if (!activeOrder || !activeNote.trim()) return;
    setSavingNoteId(activeOrder.requestId);
    try {
      await onSavePaymentReference(activeOrder.requestId, activeNote.trim());
      setActiveOrder(null);
      setActiveNote('');
    } finally {
      setSavingNoteId(null);
    }
  }

  async function handleSaveInlineNote(requestId: string) {
    setSavingNoteId(requestId);
    try {
      await onSavePaymentReference(requestId, inlineNoteDraft.trim());
      setEditingNoteId(null);
      setInlineNoteDraft('');
    } finally {
      setSavingNoteId(null);
    }
  }

  function startEdit(req: CustomRequest) {
    setEditing(req);
    setEditTopic(req.topic);
    const isPreset =
      req.audioLayer === 'brown noise' ||
      req.audioLayer === 'soft rain' ||
      req.audioLayer === 'ambient music';
    setEditAudioLayer(isPreset ? (req.audioLayer as AudioLayerPreset) : 'other');
    setEditCustomAudioLayer(isPreset ? '' : req.audioLayer);
    setEditPerspective(req.perspective);
    setEditDetails(req.details);
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || !editTopic.trim()) return;
    const editingIsFree = isFreePackageTier(editing.packageTier);
    if (!editingIsFree && !editDetails.trim()) return;
    const resolvedEditAudioLayer = editingIsFree
      ? editing.audioLayer
      : editAudioLayer === 'other'
        ? editCustomAudioLayer.trim()
        : editAudioLayer;
    if (!editingIsFree && editAudioLayer === 'other' && !resolvedEditAudioLayer) return;
    await onUpdateRequest(editing.id, {
      topic: editTopic.trim().slice(0, FIELD_LIMITS.topic),
      audioLayer: resolvedEditAudioLayer.slice(0, FIELD_LIMITS.audioLayer),
      perspective: editingIsFree ? editing.perspective : editPerspective,
      details: editingIsFree ? '' : editDetails.trim().slice(0, FIELD_LIMITS.details),
    });
    setEditing(null);
  }

  return (
    <div className="max-w-6xl mx-auto px-6 pt-12 space-y-20">
      {/* Intro header banner */}
      <section className="space-y-8 pb-14 border-b border-[#E8E8EA]">
        <div className="w-full border border-[#E8E8EA] bg-white overflow-hidden">
          <FeatherImage
            src="/assets/aistudio/White_Minimalist_Simple_Aesthetic_Name_Twitter_Header_29e0db61.png"
            alt="hands holding crystals in soft monochrome light"
            aspectClass="aspect-[3/1]"
            feathered={false}
            imgClassName="object-center"
          />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs text-[#71717A]">custom subliminal shop</p>
            <h1 className="font-serif text-[clamp(2.25rem,3.8vw,3.3rem)] leading-[1.08] text-[#1C1C1E]">
              is there a specific subliminal you want made?
            </h1>
          </div>
          <div className="lg:col-span-5 space-y-3">
            <p className="text-sm text-[#52525B] leading-relaxed">
              pick the free tier to suggest a topic for a public youtube upload, or choose a paid
              custom tier to pay directly through paypal and paste your email or note to match your
              order.
            </p>
            <p className="text-xs text-[#71717A]">
              note: free requests are topic-only (no affirmation requests). paid orders are marked
              confirmed once matched in paypal, and refunds can be done up until the subliminal is
              received.
            </p>
          </div>
        </div>
      </section>

      {unredeemedPrize && (
        <div className="bg-[#1D1C1A] border border-[#D6A586]/80 text-[#E8DCE0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#F3CF7A]">
              1st place monthly listener prize · {formatMonthKeyLabel(unredeemedPrize.monthKey)}
            </p>
            <h2 className="font-serif text-2xl text-[#E8DCE0]">
              you won a free express subliminal ($10 value)
            </h2>
            <p className="text-xs text-[#C7B6D4]">
              choose your topic, audio bed, affirmation voice, and custom details below — no paypal
              payment required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedTier('express');
              setClaimingPrize(true);
              setErrorText('');
            }}
            className="px-5 py-2.5 text-xs font-medium bg-[#F3CF7A] text-[#161210] hover:bg-[#FFF1B8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isClaimingPrize ? 'prize applied to express' : 'use free express prize'}
          </button>
        </div>
      )}

      {activeOrder && (
        <div
          ref={activeOrderCardRef}
          className="bg-white border border-[#1C1C1E] p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-[#71717A]">request saved · complete payment</p>
              <h2 className="font-serif text-2xl text-[#1C1C1E]">
                pay ${activeOrder.priceUsd} on paypal for “{activeOrder.topic}”
              </h2>
              <p className="text-xs text-[#52525B]">
                {activeOrder.packageTier} · include reference{' '}
                <button
                  type="button"
                  onClick={() => void copyRefCode(activeOrder.refCode)}
                  className="inline-flex items-center gap-1 text-[#1C1C1E] underline underline-offset-4 cursor-pointer"
                >
                  <span className="tabular-nums">{activeOrder.refCode}</span>
                  <Copy className="w-3 h-3" />
                </button>{' '}
                in your paypal note, then save your paypal email or note below to match.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveOrder(null)}
              aria-label="close paypal checkout panel"
              className="p-1 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeOrder.paypalUrl ? (
              <a
                href={activeOrder.paypalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-2.5 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>pay ${activeOrder.priceUsd} on paypal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <p className="text-xs text-[#71717A] bg-[#F2F2F3] border border-[#E8E8EA] px-4 py-2">
                paypal link not added yet — your request is safely saved under my requests.
              </p>
            )}
            <button
              type="button"
              onClick={() => void copyRefCode(activeOrder.refCode)}
              className="px-4 py-2.5 text-xs border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>copy {activeOrder.refCode}</span>
            </button>
          </div>

          <form
            onSubmit={handleSaveActiveNote}
            className="pt-4 border-t border-[#F2F2F3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <label className="flex-1 block space-y-1.5">
              <span className="text-xs text-[#52525B]">
                after paying, paste your paypal email, name, or note to match
              </span>
              <input
                ref={activeNoteInputRef}
                type="text"
                value={activeNote}
                onChange={(event) => setActiveNote(event.target.value)}
                maxLength={FIELD_LIMITS.paymentReference}
                placeholder={`e.g. name@email.com or ${activeOrder.refCode}`}
                required
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={savingNoteId === activeOrder.requestId}
              className="px-5 py-2.5 text-xs font-medium border border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#1C1C1E] hover:text-[#FAFAFA] transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              {savingNoteId === activeOrder.requestId ? 'saving...' : 'save payment note'}
            </button>
          </form>
        </div>
      )}

      {/* Contiguous builder & summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl text-[#1C1C1E]">01. select a package</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PACKAGE_OPTIONS.map((pkg) => {
                const selected = pkg.id === selectedTier;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                      onClick={() => {
                        setSelectedTier(pkg.id);
                        if (pkg.id === 'express' && unredeemedPrize) {
                          setClaimingPrize(true);
                        } else {
                          setClaimingPrize(false);
                        }
                        setErrorText('');
                      }}
                    className={`p-4 text-left border transition-colors flex flex-col justify-between gap-4 cursor-pointer ${
                      selected
                        ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                        : 'bg-white border-[#E8E8EA] text-[#1C1C1E] hover:border-[#1C1C1E]/50'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-serif text-xl">{pkg.title}</span>
                        <span className="text-sm tabular-nums">
                          {pkg.id === 'express' && unredeemedPrize
                            ? 'free (prize)'
                            : pkg.priceUsd === 0
                              ? 'free'
                              : `$${pkg.priceUsd}`}
                        </span>
                      </div>
                      <ul
                        className={`space-y-1.5 text-xs leading-snug ${
                          selected ? 'text-[#E4E4E7]' : 'text-[#52525B]'
                        }`}
                      >
                        {pkg.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className={`mt-1.5 w-1 h-1 rounded-full shrink-0 ${
                                selected ? 'bg-[#D4D4D8]' : 'bg-[#71717A]'
                              }`}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <p
                      className={`text-[11px] tabular-nums ${
                        selected ? 'text-[#A1A1AA]' : 'text-[#71717A]'
                      }`}
                    >
                      est. {pkg.turnaround}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {!isFreeTier && (
            <div className="space-y-3 pt-4 border-t border-[#E8E8EA]">
              <h2 className="font-serif text-2xl text-[#1C1C1E]">02. audio layer & voice</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {AUDIO_LAYERS.map((layer) => {
                  const active = audioLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setAudioLayer(layer.id)}
                      className={`p-3.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F2F2F3] border-[#1C1C1E]'
                          : 'bg-white border-[#E8E8EA] hover:border-[#A1A1AA]'
                      }`}
                    >
                      <p className="text-xs font-medium text-[#1C1C1E]">{layer.label}</p>
                      <p className="text-xs text-[#71717A] mt-0.5">{layer.note}</p>
                    </button>
                  );
                })}
              </div>

              {audioLayer === 'other' && (
                <label className="block space-y-1.5 pt-1">
                  <span className="text-xs text-[#52525B]">write your own audio bed</span>
                  <input
                    type="text"
                    value={customAudioLayer}
                    onChange={(event) => setCustomAudioLayer(event.target.value)}
                    maxLength={FIELD_LIMITS.audioLayer}
                    required
                    placeholder="e.g. pink noise, ocean waves, soft lofi, quiet fireplace..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                  />
                </label>
              )}

              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs text-[#52525B]">affirmation style</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMindset(null);
                      setGuideOpen(true);
                    }}
                    className="text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity cursor-pointer"
                  >
                    wondering what affirmations would suit you best?
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PERSPECTIVES.map((item) => {
                    const active = perspective === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPerspective(item.id)}
                        className={`p-3 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F2F2F3] border-[#1C1C1E]'
                            : 'bg-white border-[#E8E8EA] hover:border-[#A1A1AA]'
                        }`}
                      >
                        <p className="text-xs font-medium text-[#1C1C1E]">{item.label}</p>
                        <p className="text-[11px] text-[#71717A] mt-1 leading-snug">
                          {item.example}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4 pt-4 border-t border-[#E8E8EA]">
            <h2 className="font-serif text-2xl text-[#1C1C1E]">
              {isFreeTier ? '02. suggest your topic' : '03. describe your request'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#52525B]">your name / alias</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={FIELD_LIMITS.displayName}
                  placeholder={defaultDisplayName || 'e.g. ariana'}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-[#52525B]">
                  {isFreeTier ? 'subliminal topic' : 'focus topic'}
                </span>
                <input
                  type="text"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={FIELD_LIMITS.topic}
                  placeholder={
                    isFreeTier
                      ? 'e.g. glossy healthy hair'
                      : 'e.g. soft doe eyes & clear skin'
                  }
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                />
              </label>
            </div>
            {isFreeTier ? (
              <p className="text-xs text-[#71717A] leading-relaxed bg-[#F2F2F3] border border-[#E8E8EA] px-4 py-3">
                free requests let you pick the topic only — no audio bed choice or affirmation
                choice. i will write the affirmations using my &ldquo;are&rdquo; over &ldquo;have&rdquo;
                style and post the finished subliminal publicly on youtube within a week.
              </p>
            ) : (
              <label className="block space-y-1.5">
                <span className="text-xs text-[#52525B]">
                  specific benefits, affirmation notes, or gentle exclusions
                </span>
                <textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  maxLength={FIELD_LIMITS.details}
                  rows={5}
                  required
                  placeholder="list the exact positive outcomes you want woven into your script, plus any words you prefer to avoid..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none resize-y"
                />
                <span className="block text-right text-[11px] text-[#A1A1AA] tabular-nums">
                  {details.length} / {FIELD_LIMITS.details}
                </span>
              </label>
            )}
          </div>

          {errorText && (
            <p className="text-xs text-[#1C1C1E] bg-[#F2F2F3] border border-[#1C1C1E] px-4 py-2.5">
              {errorText}
            </p>
          )}

          {submittedReceipt && (
            <div className="bg-white border border-[#1C1C1E] p-5 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#1C1C1E] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>request saved to your queue</span>
                </p>
                <p className="text-xs text-[#52525B]">
                  “{submittedReceipt.topic}” · {submittedReceipt.packageTier} · free
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmittedReceipt(null)}
                className="text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                aria-label="dismiss confirmation"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-8 py-3 text-sm font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isSignedIn
              ? submitting
                ? 'saving request...'
                : isClaimingPrize
                  ? 'claim free express subliminal'
                  : isFreeTier
                    ? 'submit topic request'
                    : `submit & pay with paypal ($${activePackage.priceUsd})`
              : 'sign in to submit request'}
          </button>
        </form>

        {/* Sticky summary panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E8E8EA] p-6 space-y-5">
          <p className="text-xs text-[#71717A]">request summary</p>
          <div className="space-y-3 border-t border-b border-[#F2F2F3] py-4 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[#52525B]">package</span>
              <span className="font-serif text-xl text-[#1C1C1E]">{activePackage.title}</span>
            </div>
            {isFreeTier ? (
              <>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">release</span>
                  <span className="text-[#1C1C1E]">{activePackage.releaseLabel}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">audio bed & affirmations</span>
                  <span className="text-[#1C1C1E]">curated by sweetener</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">estimated delivery</span>
                  <span className="text-[#1C1C1E] tabular-nums">{activePackage.turnaround}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">audio bed</span>
                  <span className="text-[#1C1C1E] text-right">
                    {audioLayer === 'other'
                      ? customAudioLayer.trim() || 'other (write your own)'
                      : audioLayer}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">affirmation voice</span>
                  <span className="text-[#1C1C1E]">{perspective}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">release</span>
                  <span className="text-[#1C1C1E]">{activePackage.releaseLabel}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">availability</span>
                  <span className="text-[#1C1C1E]">{activePackage.availabilityLabel}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">payment method</span>
                  <span className="text-[#1C1C1E]">
                    {isClaimingPrize && unredeemedPrize
                      ? `monthly listener prize (${formatMonthKeyLabel(unredeemedPrize.monthKey)})`
                      : 'paypal'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="text-[#52525B]">estimated delivery</span>
                  <span className="text-[#1C1C1E] tabular-nums">{activePackage.turnaround}</span>
                </div>
              </>
            )}
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-[#52525B]">estimated total</span>
            <span className="font-serif text-3xl text-[#1C1C1E] tabular-nums">
              {isFreeTier || isClaimingPrize ? 'free' : `$${activePackage.priceUsd}`}
            </span>
          </div>
          <p className="text-xs text-[#71717A] leading-relaxed">
            {isClaimingPrize
              ? 'as the 1st place monthly listener winner, your express custom subliminal ($10 value) is completely free — pick your topic, audio bed, affirmation voice, and custom details.'
              : isFreeTier
                ? 'free requests let you pick a topic only (no audio bed or affirmation choice). finished videos take up to a week and are posted publicly on @sweetenershops on youtube.'
                : activeTierPaypalUrl
                  ? 'clicking submit opens paypal in a new tab with the exact amount pre-filled, then paste your paypal email or note here so your order is matched quickly. refunds can be done up until the subliminal is received.'
                  : 'the creator has not pasted a paypal.me link yet — you can still submit your request now and pay once the link is added. refunds can be done up until the subliminal is received.'}
          </p>
        </aside>
      </section>

      {/* Saved requests tracker */}
      <section className="pt-14 border-t border-[#E8E8EA] space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-3xl text-[#1C1C1E]">my requests</h2>
          <p className="text-sm text-[#52525B]">
            track paypal matching, scripting, audio layering, and delivery links across devices.
          </p>
        </div>

        {!isSignedIn ? (
          <div className="bg-white border border-[#E8E8EA] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#52525B]">
              sign in with google to view your saved custom subliminal requests.
            </p>
            <button
              type="button"
              onClick={onRequireSignIn}
              className="px-5 py-2.5 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors whitespace-nowrap cursor-pointer"
            >
              sign in
            </button>
          </div>
        ) : loading ? (
          <p className="text-sm text-[#71717A]">loading your saved requests...</p>
        ) : requests.length === 0 ? (
          <div className="bg-white border border-[#E8E8EA] p-10 text-center space-y-1.5">
            <p className="font-serif italic text-2xl text-[#1C1C1E]">no requests yet</p>
            <p className="text-xs text-[#71717A]">
              use the form above whenever you feel ready for a custom track.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8EA] border-t border-b border-[#E8E8EA] bg-white">
            {requests.map((req) => {
              const isFree = isFreePackageTier(req.packageTier);
              const isPrize = req.isPrizeRedemption === true;
              const isPaid = req.paymentVerified === true;
              const note = req.paymentReference || '';
              const refCode = getOrderRefCode(req.id);
              const payUrl = getPayPalCheckoutUrl(paypalSettings, req.packageTier, req.priceUsd);
              const canPay =
                !isFree &&
                !isPrize &&
                !isPaid &&
                req.status !== 'delivered' &&
                req.status !== 'cancelled';
              const paymentLabel = isPrize
                ? 'monthly winner prize · free'
                : isFree
                  ? 'free'
                  : isPaid
                    ? 'paid · confirmed'
                    : note
                      ? 'note submitted'
                      : 'awaiting payment';

              return (
                <div key={req.id} className="p-6 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                        <span className="text-[#1C1C1E] font-medium">
                          {STATUS_LABEL[req.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{req.packageTier}</span>
                        <span aria-hidden="true">·</span>
                        <span>{isFree ? 'youtube upload' : req.audioLayer}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {isPrize
                            ? 'free (prize)'
                            : isFree
                              ? 'free'
                              : `$${req.priceUsd}`}
                        </span>
                        {!isFree && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isPaid || isPrize ? 'text-[#1C1C1E] font-medium' : 'text-[#71717A]'
                              }
                            >
                              {paymentLabel}
                            </span>
                            {!isPrize && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{refCode}</span>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl text-[#1C1C1E]">{req.topic}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                      {canPay && payUrl && (
                        <a
                          href={payUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>pay on paypal</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => startEdit(req)}
                          className="px-3 py-1.5 border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>edit</span>
                        </button>
                      )}
                      {req.status !== 'delivered' && req.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => void onCancelRequest(req.id)}
                          className="px-3 py-1.5 border border-[#E8E8EA] text-[#52525B] hover:border-[#1C1C1E] hover:text-[#1C1C1E] cursor-pointer"
                        >
                          cancel
                        </button>
                      )}
                      {(req.status === 'pending' || req.status === 'cancelled') && (
                        <button
                          type="button"
                          onClick={() => void onDeleteRequest(req.id)}
                          aria-label="delete request"
                          className="p-1.5 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {req.details ? (
                    <p className="text-sm text-[#52525B] leading-relaxed">{req.details}</p>
                  ) : (
                    <p className="text-xs text-[#71717A]">
                      topic-only request — will be posted publicly on youtube (no custom
                      affirmations).
                    </p>
                  )}

                  {!isFree && !isPrize && req.status !== 'cancelled' && (
                    <div className="pt-3 border-t border-[#F2F2F3] space-y-2">
                      {editingNoteId === req.id ? (
                        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                          <input
                            type="text"
                            value={inlineNoteDraft}
                            onChange={(event) => setInlineNoteDraft(event.target.value)}
                            maxLength={FIELD_LIMITS.paymentReference}
                            placeholder={`paypal email, name, or ${refCode}`}
                            className="flex-1 px-3 py-1.5 text-xs border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingNoteId === req.id}
                              onClick={() => void handleSaveInlineNote(req.id)}
                              className="px-3.5 py-1.5 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-50 cursor-pointer"
                            >
                              save note
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(null);
                                setInlineNoteDraft('');
                              }}
                              className="px-3 py-1.5 text-xs border border-[#E8E8EA] text-[#52525B] cursor-pointer"
                            >
                              cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <p className="text-[#52525B]">
                            <span className="text-[#71717A]">paypal match note: </span>
                            {note ? (
                              <span className="text-[#1C1C1E]">{note}</span>
                            ) : (
                              <span>none yet</span>
                            )}
                          </p>
                          {!isPaid && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => void copyRefCode(refCode)}
                                className="text-[#71717A] hover:text-[#1C1C1E] underline underline-offset-4 cursor-pointer"
                              >
                                copy {refCode}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(req.id);
                                  setInlineNoteDraft(note);
                                }}
                                className="text-[#1C1C1E] underline underline-offset-4 cursor-pointer"
                              >
                                {note ? 'edit payment note' : 'add payment note'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {(req.creatorNote || req.deliveryUrl) && (
                    <div className="pt-3 border-t border-[#F2F2F3] space-y-2">
                      {req.creatorNote && (
                        <p className="text-xs text-[#1C1C1E]">
                          <span className="text-[#71717A]">note from sweetener: </span>
                          {req.creatorNote}
                        </p>
                      )}
                      {req.deliveryUrl && (
                        <a
                          href={req.deliveryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70"
                        >
                          <span>
                            {isFree ? 'watch on youtube' : 'open delivered track'}
                          </span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Edit pending request modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1C1E]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="edit custom request"
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-[#E8E8EA] max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[#1C1C1E]">edit pending request</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-[#52525B]">
                {isFreePackageTier(editing.packageTier) ? 'subliminal topic' : 'focus topic'}
              </span>
              <input
                type="text"
                value={editTopic}
                onChange={(event) => setEditTopic(event.target.value)}
                maxLength={FIELD_LIMITS.topic}
                required
                className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
              />
            </label>
            {!isFreePackageTier(editing.packageTier) && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">audio layer</span>
                    <select
                      value={editAudioLayer}
                      onChange={(event) =>
                        setEditAudioLayer(event.target.value as AudioLayerPreset)
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D8] bg-white focus:border-[#1C1C1E] outline-none"
                    >
                      {AUDIO_LAYERS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">voice</span>
                    <select
                      value={editPerspective}
                      onChange={(event) =>
                        setEditPerspective(event.target.value as AffirmationPerspective)
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D8] bg-white focus:border-[#1C1C1E] outline-none"
                    >
                      {PERSPECTIVES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {editAudioLayer === 'other' && (
                  <label className="block space-y-1">
                    <span className="text-xs text-[#52525B]">custom audio bed</span>
                    <input
                      type="text"
                      value={editCustomAudioLayer}
                      onChange={(event) => setEditCustomAudioLayer(event.target.value)}
                      maxLength={FIELD_LIMITS.audioLayer}
                      required
                      placeholder="e.g. pink noise, ocean waves, soft lofi..."
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none"
                    />
                  </label>
                )}
                <label className="block space-y-1">
                  <span className="text-xs text-[#52525B]">details</span>
                  <textarea
                    value={editDetails}
                    onChange={(event) => setEditDetails(event.target.value)}
                    maxLength={FIELD_LIMITS.details}
                    rows={4}
                    required
                    className="w-full px-3 py-2 text-sm border border-[#D4D4D8] focus:border-[#1C1C1E] outline-none resize-y"
                  />
                </label>
              </>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs text-[#52525B] border border-[#E8E8EA] hover:border-[#1C1C1E] cursor-pointer"
              >
                cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
              >
                save changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Affirmation style guide modal */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1C1E]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="affirmation style guide"
          onClick={(event) => {
            if (event.target === event.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="bg-white border border-[#E8E8EA] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#71717A]">affirmation guide</p>
                <h3 className="font-serif text-2xl text-[#1C1C1E]">
                  wondering what affirmations would suit you best?
                </h3>
                <p className="text-xs text-[#52525B] leading-relaxed">
                  pick your current mindset below or read each option to find the phrasing that
                  feels safest and most natural for you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="close affirmation guide"
                className="p-1 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#1C1C1E]">
                where does your mindset feel right now?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'positive', label: 'positive' },
                    { id: 'neutral', label: 'neutral' },
                    { id: 'negative', label: 'negative' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedMindset(opt.id)}
                    className={`p-3 text-left text-xs border transition-colors cursor-pointer ${
                      selectedMindset === opt.id
                        ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                        : 'bg-[#FAFAFA] border-[#E8E8EA] text-[#1C1C1E] hover:border-[#1C1C1E]/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {PERSPECTIVES.map((item, idx) => {
                const info = AFFIRMATION_GUIDE[item.id];
                const isRecommended =
                  (selectedMindset === 'positive' && item.id === 'you are') ||
                  (selectedMindset === 'neutral' &&
                    (item.id === 'you are' || item.id === 'i am')) ||
                  (selectedMindset === 'negative' &&
                    (item.id === 'i am' || item.id === 'mixed'));
                const isSelected = perspective === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-4 border transition-colors space-y-2.5 ${
                      isRecommended
                        ? 'bg-[#F2F2F3] border-[#1C1C1E]'
                        : 'bg-white border-[#E8E8EA]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-serif text-xl text-[#1C1C1E]">
                          {idx + 1}. {info.title}
                        </p>
                        <p className="text-[11px] text-[#71717A]">({info.recommended})</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPerspective(item.id);
                          setGuideOpen(false);
                        }}
                        className={`px-4 py-1.5 text-xs transition-colors cursor-pointer ${
                          isRecommended || isSelected
                            ? 'bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236]'
                            : 'border border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E]'
                        }`}
                      >
                        {isSelected ? `selected · ${item.id}` : `use ${item.id}`}
                      </button>
                    </div>
                    <p className="text-xs text-[#52525B] leading-relaxed">{info.why}</p>
                    <p className="text-xs italic text-[#1C1C1E]">{info.example}</p>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[#E8E8EA] flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setGuideOpen(false);
                  setTriangleOpen(true);
                }}
                className="px-5 py-2.5 text-xs border border-[#1C1C1E] text-[#1C1C1E] hover:bg-[#1C1C1E] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                what is the manifestation triangle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manifestation triangle modal */}
      {triangleOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1C1E]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="manifestation triangle"
          onClick={(event) => {
            if (event.target === event.currentTarget) setTriangleOpen(false);
          }}
        >
          <div className="bg-white border border-[#E8E8EA] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#71717A]">mindset guide</p>
                <h3 className="font-serif text-2xl text-[#1C1C1E]">manifestation triangle</h3>
                <p className="text-xs text-[#52525B] leading-relaxed">
                  the three different parts of the manifestation triangle: positive at the top,
                  neutral in the middle, and negative at the bottom.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTriangleOpen(false)}
                aria-label="close manifestation triangle"
                className="p-1 text-[#71717A] hover:text-[#1C1C1E] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#FAFAFA] border border-[#E8E8EA] p-5 flex flex-col items-center">
              <svg
                viewBox="0 0 320 216"
                className="w-full max-w-xs text-[#1C1C1E]"
                role="img"
                aria-label="manifestation triangle with positive at the top, neutral in the middle, and negative at the bottom"
              >
                <polygon
                  points="160,16 34,196 286,196"
                  fill="#FFFFFF"
                  stroke="#1C1C1E"
                  strokeWidth="1.2"
                />
                <line x1="118" y1="76" x2="202" y2="76" stroke="#1C1C1E" strokeWidth="1" />
                <line x1="76" y1="136" x2="244" y2="136" stroke="#1C1C1E" strokeWidth="1" />
                <text
                  x="160"
                  y="60"
                  textAnchor="middle"
                  className="fill-[#1C1C1E] text-[11px] font-medium"
                >
                  positive
                </text>
                <text
                  x="160"
                  y="111"
                  textAnchor="middle"
                  className="fill-[#1C1C1E] text-[11px] font-medium"
                >
                  neutral
                </text>
                <text
                  x="160"
                  y="171"
                  textAnchor="middle"
                  className="fill-[#1C1C1E] text-[11px] font-medium"
                >
                  negative
                </text>
              </svg>
            </div>

            <div className="divide-y divide-[#E8E8EA] border-t border-b border-[#E8E8EA]">
              <div className="py-3.5 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-serif text-lg text-[#1C1C1E]">positive</p>
                  <span className="text-[11px] text-[#71717A]">top</span>
                </div>
                <p className="text-xs text-[#52525B] leading-relaxed">
                  you&rsquo;re the type to get immediate or fast results from subliminals. you are
                  an optimist and truly expect the best out of life.
                </p>
              </div>

              <div className="py-3.5 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-serif text-lg text-[#1C1C1E]">neutral</p>
                  <span className="text-[11px] text-[#71717A]">middle</span>
                </div>
                <p className="text-xs text-[#52525B] leading-relaxed">
                  most subliminals work but you notice that some work more than others. you
                  don&rsquo;t expect the worst or expect the best.
                </p>
              </div>

              <div className="py-3.5 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-serif text-lg text-[#1C1C1E]">negative</p>
                  <span className="text-[11px] text-[#71717A]">bottom</span>
                </div>
                <p className="text-xs text-[#52525B] leading-relaxed">
                  most subliminals probably don&rsquo;t work or as fast as it does for other
                  people. you have for a long time wallowed in your negative thoughts and never
                  really made an effort to challenge them.
                </p>
              </div>
            </div>

            <p className="text-xs text-[#1C1C1E] bg-[#F2F2F3] border border-[#E8E8EA] px-4 py-3 leading-relaxed">
              remember: no person falls into the same mindset all the time and sometimes you can be
              somewhere in-between mindsets.
            </p>

            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setTriangleOpen(false);
                  setGuideOpen(true);
                }}
                className="text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 cursor-pointer"
              >
                back to affirmation guide
              </button>
              <button
                type="button"
                onClick={() => setTriangleOpen(false)}
                className="px-4 py-2 text-xs bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer shrink-0"
              >
                close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
