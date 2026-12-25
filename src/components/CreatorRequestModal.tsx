import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, Check, ExternalLink, Trash2, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  isValidOptionalYouTubeUrl,
  type CreatorRequest,
} from '../types';

interface CreatorRequestModalProps {
  open: boolean;
  onClose: () => void;
  creatorRequests: CreatorRequest[];
  votedRequestIds: Set<string>;
  currentUid: string | null;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSubmitCreatorRequest: (payload: {
    creatorName: string;
    youtubeHandle: string;
    youtubeUrl: string;
    note: string;
  }) => Promise<boolean>;
  onToggleVoteCreatorRequest: (request: CreatorRequest) => Promise<void>;
  onDeleteCreatorRequest: (requestId: string) => Promise<void>;
}

export function CreatorRequestModal({
  open,
  onClose,
  creatorRequests,
  votedRequestIds,
  currentUid,
  isSignedIn,
  onRequireSignIn,
  onSubmitCreatorRequest,
  onToggleVoteCreatorRequest,
  onDeleteCreatorRequest,
}: CreatorRequestModalProps) {
  const [creatorName, setCreatorName] = useState('');
  const [youtubeHandle, setYoutubeHandle] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const sortedRequests = useMemo(
    () =>
      [...creatorRequests].sort((a, b) => {
        if (a.status === 'requested' && b.status !== 'requested') return -1;
        if (a.status !== 'requested' && b.status === 'requested') return 1;
        const voteDiff = (b.votesCount || 0) - (a.votesCount || 0);
        if (voteDiff !== 0) return voteDiff;
        return (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0);
      }),
    [creatorRequests],
  );

  const matchingExisting = useMemo(() => {
    const q = creatorName.trim().toLowerCase();
    if (q.length < 2) return null;
    return (
      creatorRequests.find(
        (r) =>
          r.creatorName.toLowerCase() === q ||
          (r.youtubeHandle && r.youtubeHandle.toLowerCase().replace(/^@/, '') === q.replace(/^@/, '')),
      ) || null
    );
  }, [creatorName, creatorRequests]);

  if (!open) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setError('');
    const cleanName = creatorName.trim().slice(0, FIELD_LIMITS.creatorRequestName);
    const rawHandle = youtubeHandle.trim();
    const cleanHandle = rawHandle
      ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`).slice(
          0,
          FIELD_LIMITS.creatorRequestHandle,
        )
      : '';
    const cleanUrl = youtubeUrl.trim().slice(0, FIELD_LIMITS.creatorRequestUrl);
    const cleanNote = note.trim().slice(0, FIELD_LIMITS.creatorRequestNote);

    if (!cleanName) {
      setError('enter the creator’s name.');
      return;
    }
    if (cleanUrl && !isValidOptionalYouTubeUrl(cleanUrl)) {
      setError('channel link must be an https://youtube.com link.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmitCreatorRequest({
        creatorName: cleanName,
        youtubeHandle: cleanHandle,
        youtubeUrl: cleanUrl,
        note: cleanNote,
      });
      if (ok) {
        setCreatorName('');
        setYoutubeHandle('');
        setYoutubeUrl('');
        setNote('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1C1E]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="request a subliminal creator"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAFAFA] border border-[#E8E8EA] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.2)]">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E8E8EA] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-0.5">
            <p className="text-[11px] text-[#71717A]">community demand list</p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1C1E] leading-tight">
              request a subliminal creator
            </h2>
            <p className="text-xs text-[#52525B]">
              suggest a trusted youtube subliminal maker or upvote existing requests so we can add
              the most wanted channels.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close creator request modal"
            className="p-2 text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto flex-1 p-6 space-y-8">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E8E8EA] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-[#52525B]">creator name *</span>
                <input
                  type="text"
                  value={creatorName}
                  onChange={(event) => {
                    setCreatorName(event.target.value);
                    setError('');
                  }}
                  maxLength={FIELD_LIMITS.creatorRequestName}
                  placeholder="e.g. v1per"
                  required
                  className="w-full px-3 py-2 text-sm bg-[#FAFAFA] border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs text-[#52525B]">youtube @handle (optional)</span>
                <input
                  type="text"
                  value={youtubeHandle}
                  onChange={(event) => setYoutubeHandle(event.target.value)}
                  maxLength={FIELD_LIMITS.creatorRequestHandle}
                  placeholder="e.g. @creatorhandle"
                  className="w-full px-3 py-2 text-sm bg-[#FAFAFA] border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
                />
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="text-xs text-[#52525B]">youtube channel link (optional)</span>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(event) => {
                  setYoutubeUrl(event.target.value);
                  setError('');
                }}
                maxLength={FIELD_LIMITS.creatorRequestUrl}
                placeholder="https://www.youtube.com/@..."
                className="w-full px-3 py-2 text-sm bg-[#FAFAFA] border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-xs text-[#52525B]">why add them? (optional)</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={FIELD_LIMITS.creatorRequestNote}
                rows={2}
                placeholder="share what kind of subliminals they make or why you trust them..."
                className="w-full px-3 py-2 text-sm bg-[#FAFAFA] border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none resize-none"
              />
            </label>

            {matchingExisting && (
              <div className="bg-[#F2F2F3] border border-[#D4D4D8] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#1C1C1E]">
                  “{matchingExisting.creatorName}” is already requested ({matchingExisting.votesCount}{' '}
                  {matchingExisting.votesCount === 1 ? 'vote' : 'votes'}).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequireSignIn();
                      return;
                    }
                    void onToggleVoteCreatorRequest(matchingExisting);
                  }}
                  className="px-2.5 py-1 bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] cursor-pointer"
                >
                  {votedRequestIds.has(matchingExisting.id) ? 'upvoted ✓' : 'upvote instead'}
                </button>
              </div>
            )}

            {error && <p className="text-xs text-red-700">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-[#71717A]">
                {isSignedIn
                  ? 'new requests automatically count your first vote.'
                  : 'sign in with google to submit a request or vote.'}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {submitting
                  ? 'submitting...'
                  : isSignedIn
                    ? 'submit request'
                    : 'sign in to request'}
              </button>
            </div>
          </form>

          {/* Community requested creators list */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif text-xl text-[#1C1C1E]">
                requested creators ({sortedRequests.length})
              </h3>
              <span className="text-[11px] text-[#71717A]">sorted by votes</span>
            </div>

            {sortedRequests.length === 0 ? (
              <div className="bg-white border border-[#E8E8EA] p-8 text-center space-y-1">
                <p className="font-serif italic text-xl text-[#1C1C1E]">no requests yet</p>
                <p className="text-xs text-[#71717A]">
                  be the first to suggest a subliminal creator above.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
                {sortedRequests.map((req) => {
                  const hasVoted = votedRequestIds.has(req.id);
                  const isOwn = currentUid === req.ownerId;
                  return (
                    <div
                      key={req.id}
                      className="p-4 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h4 className="font-serif text-lg text-[#1C1C1E] leading-snug">
                            {req.creatorName}
                          </h4>
                          {req.youtubeHandle && (
                            <span className="text-[11px] text-[#71717A]">{req.youtubeHandle}</span>
                          )}
                          {req.status === 'added' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#1C1C1E] font-medium">
                              <Check className="w-3 h-3" />
                              added
                            </span>
                          )}
                          {req.status === 'declined' && (
                            <span className="text-[11px] text-[#71717A]">not added</span>
                          )}
                        </div>
                        {req.note && (
                          <p className="text-xs text-[#52525B] leading-relaxed">{req.note}</p>
                        )}
                        <div className="flex items-center gap-3 pt-0.5 text-[11px] text-[#71717A]">
                          {req.youtubeUrl && isValidOptionalYouTubeUrl(req.youtubeUrl) && (
                            <a
                              href={req.youtubeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:text-[#1C1C1E]"
                            >
                              <span>channel link</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                          {isOwn && (
                            <button
                              type="button"
                              onClick={() => void onDeleteCreatorRequest(req.id)}
                              className="inline-flex items-center gap-1 hover:text-[#1C1C1E] cursor-pointer"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              <span>remove</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isSignedIn) {
                            onRequireSignIn();
                            return;
                          }
                          void onToggleVoteCreatorRequest(req);
                        }}
                        aria-pressed={hasVoted}
                        aria-label={`${hasVoted ? 'remove vote for' : 'upvote'} ${req.creatorName}`}
                        className={`shrink-0 min-w-[54px] px-2.5 py-2 border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                          hasVoted
                            ? 'bg-[#1C1C1E] border-[#1C1C1E] text-[#FAFAFA]'
                            : 'bg-white border-[#D4D4D8] text-[#1C1C1E] hover:border-[#1C1C1E]'
                        }`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span className="text-xs font-medium tabular-nums leading-none">
                          {req.votesCount || 0}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
