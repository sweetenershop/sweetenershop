import { useEffect, useState } from 'react';
import { Flag, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  MODERATION_REASON_LABELS,
  type ModerationReason,
  type ModerationTargetType,
} from '../types';

export interface ReportTarget {
  targetType: ModerationTargetType;
  targetId: string;
  parentId: string;
  targetAuthorId: string;
  targetAuthorLabel: string;
  contentSnapshot: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmitReport: (payload: ReportTarget & { reason: ModerationReason; note: string }) => Promise<void>;
}

const REASON_OPTIONS: ModerationReason[] = [
  'harassment_or_harm',
  'links_or_spam',
  'explicit_content',
  'medical_claims',
  'privacy_or_doxxing',
  'impersonation',
  'other',
];

const TARGET_LABEL: Record<ModerationTargetType, string> = {
  post: 'feed post',
  reply: 'feed reply',
  direct_message: 'direct message',
};

export function ReportModal({ target, onClose, onSubmitReport }: ReportModalProps) {
  const [reason, setReason] = useState<ModerationReason>('harassment_or_harm');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setReason('harassment_or_harm');
    setNote('');
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!target || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitReport({
        ...target,
        reason,
        note: note.trim().slice(0, FIELD_LIMITS.moderationNote),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="report message"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-md w-full p-5 sm:p-6 space-y-4 shadow-[0_24px_65px_rgba(0,0,0,0.7)] my-auto"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#2A2E2B]">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-[#D6A586] shrink-0" />
            <h2 className="font-serif text-xl text-[#E8DCE0] truncate">
              report {TARGET_LABEL[target.targetType]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close report dialog"
            className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#161210] border border-[#6F4B3B]/45 rounded-xs p-3 space-y-1">
          <p className="text-[11px] text-[#B4A4C9]">
            from {target.targetAuthorLabel || 'listener'}
          </p>
          <p className="text-xs text-[#E8DCE0]/88 line-clamp-3 whitespace-pre-wrap">
            {target.contentSnapshot}
          </p>
        </div>

        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="text-xs text-[#C7B6D4]">why are you reporting this?</span>
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value as ModerationReason)}
              className="w-full px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] border border-[#6F4B3B]/55 focus:border-[#D6A586] rounded-xs outline-none"
            >
              {REASON_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {MODERATION_REASON_LABELS[opt]}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-[#C7B6D4]">details (optional)</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={FIELD_LIMITS.moderationNote}
              rows={3}
              placeholder="add any context for the moderator..."
              className="w-full px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none resize-y"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#2A2E2B]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[#C7B6D4] hover:text-[#E8DCE0] cursor-pointer"
          >
            cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            {submitting ? 'submitting...' : 'submit report'}
          </button>
        </div>
      </form>
    </div>
  );
}
