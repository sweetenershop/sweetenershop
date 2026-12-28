import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { PRIVACY_SECTIONS, PRIVACY_UPDATED_LABEL } from './PrivacyView';

interface PrivacyConsentModalProps {
  open: boolean;
  loading: boolean;
  userEmail: string | null;
  onAgree: () => Promise<void>;
  onDeclineSignOut: () => Promise<void>;
}

export function PrivacyConsentModal({
  open,
  loading,
  userEmail,
  onAgree,
  onDeclineSignOut,
}: PrivacyConsentModalProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorText, setErrorText] = useState('');

  const checkScrollPosition = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      setHasScrolledToEnd(true);
    }
  }, []);

  useEffect(() => {
    if (!open || loading) {
      setHasScrolledToEnd(false);
      setAgeConfirmed(false);
      setChecked(false);
      setErrorText('');
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      checkScrollPosition();
    });
    window.addEventListener('resize', checkScrollPosition);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', checkScrollPosition);
    };
  }, [open, loading, checkScrollPosition]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  async function handleAgreeClick() {
    if (!hasScrolledToEnd || !ageConfirmed || !checked || submitting) return;
    setErrorText('');
    setSubmitting(true);
    try {
      await onAgree();
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'could not save your agreement right now. please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOutClick() {
    if (signingOut || submitting) return;
    setSigningOut(true);
    try {
      await onDeclineSignOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--pl-bg)]/95 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="privacy policy agreement"
    >
      {loading ? (
        <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-sm px-6 py-5 flex items-center gap-3 text-xs text-[var(--pl-muted)] shadow-sm">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--pl-accent)]" />
          <span>preparing your sanctuary...</span>
        </div>
      ) : (
        <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-sm w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.22)]">
          {/* Header */}
          <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-[var(--pl-border)] space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-[var(--pl-subtle)] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--pl-accent)]" />
                <span>{PRIVACY_UPDATED_LABEL}</span>
              </p>
              {userEmail && (
                <span className="text-[11px] text-[var(--pl-subtle)] truncate max-w-[220px]">
                  {userEmail}
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-[var(--pl-ink)] leading-tight">
              age confirmation (18+) &amp; privacy policy
            </h2>
            <p className="text-xs text-[var(--pl-muted)] leading-relaxed">
              sweetener is strictly for adults 18 and older. before entering your signed-in
              sanctuary, please confirm your age and read through our privacy policy below.
            </p>
          </div>

          {/* Scrollable Privacy Policy */}
          <div
            ref={scrollRef}
            onScroll={checkScrollPosition}
            className="overflow-y-auto flex-1 divide-y divide-[var(--pl-soft)] bg-[var(--pl-bg)]/45"
          >
            {PRIVACY_SECTIONS.map((section) => (
              <section key={section.title} className="px-6 sm:px-8 py-5 space-y-2">
                <h3 className="font-serif text-lg text-[var(--pl-ink)]">{section.title}</h3>
                <div className="space-y-2">
                  {section.paragraphs.map((text, idx) => (
                    <p key={idx} className="text-xs sm:text-sm text-[var(--pl-muted)] leading-relaxed">
                      {text}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Agreement footer */}
          <div className="px-6 sm:px-8 py-5 border-t border-[var(--pl-border)] bg-[var(--pl-surface)] space-y-4 shrink-0">
            {!hasScrolledToEnd && (
              <p className="text-[11px] text-[var(--pl-subtle)]">
                please scroll to the end of the privacy policy above to unlock the agreement checkbox.
              </p>
            )}

            <div className="space-y-2.5">
              <label className="flex items-start gap-3 text-xs select-none cursor-pointer text-[var(--pl-ink)]">
                <span className="relative mt-0.5 flex items-center justify-center shrink-0">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    disabled={submitting}
                    onChange={(event) => setAgeConfirmed(event.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-xs border flex items-center justify-center transition-colors ${
                      ageConfirmed
                        ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                        : 'bg-[var(--pl-bg)] border-[var(--pl-border-strong)] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[2.75]" />
                  </span>
                </span>
                <span className="leading-relaxed">
                  i confirm that i am at least 18 years old.
                </span>
              </label>

              <label
                className={`flex items-start gap-3 text-xs select-none ${
                  hasScrolledToEnd ? 'cursor-pointer text-[var(--pl-ink)]' : 'opacity-50 cursor-not-allowed text-[var(--pl-subtle)]'
                }`}
              >
                <span className="relative mt-0.5 flex items-center justify-center shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!hasScrolledToEnd || submitting}
                    onChange={(event) => setChecked(event.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-xs border flex items-center justify-center transition-colors ${
                      checked
                        ? 'bg-[var(--pl-accent)] border-[var(--pl-accent)] text-[var(--pl-accent-ink)]'
                        : 'bg-[var(--pl-bg)] border-[var(--pl-border-strong)] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[2.75]" />
                  </span>
                </span>
                <span className="leading-relaxed">
                  i have read and agree to the sweetener privacy policy.
                </span>
              </label>
            </div>

            {errorText && <p className="text-xs text-[#9E4F4F]">{errorText}</p>}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={submitting || signingOut}
                onClick={() => void handleSignOutClick()}
                className="px-4 py-2 text-xs text-[var(--pl-subtle)] hover:text-[var(--pl-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{signingOut ? 'signing out...' : 'decline & sign out'}</span>
              </button>

              <button
                type="button"
                disabled={!hasScrolledToEnd || !ageConfirmed || !checked || submitting || signingOut}
                onClick={() => void handleAgreeClick()}
                className="px-6 py-2.5 text-xs font-medium bg-[var(--pl-accent)] text-[var(--pl-accent-ink)] hover:bg-[var(--pl-accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting ? 'saving...' : 'agree & enter sanctuary'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
