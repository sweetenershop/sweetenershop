import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  EyeOff,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

interface AccountDataModalProps {
  open: boolean;
  onClose: () => void;
  userEmail: string | null;
  handle: string;
  isDeactivated: boolean;
  onDownloadData: () => Promise<void>;
  onDeactivateAccount: () => Promise<void>;
  onReactivateAccount: () => Promise<void>;
  onDeleteAccountPermanently: () => Promise<void>;
}

export function AccountDataModal({
  open,
  onClose,
  userEmail,
  handle,
  isDeactivated,
  onDownloadData,
  onDeactivateAccount,
  onReactivateAccount,
  onDeleteAccountPermanently,
}: AccountDataModalProps) {
  const [exporting, setExporting] = useState(false);
  const [confirmPause, setConfirmPause] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [reactivating, setReactivating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (!open) {
      setConfirmPause(false);
      setConfirmDeleteOpen(false);
      setDeletePhrase('');
      setErrorText('');
    }
  }, [open]);

  if (!open) return null;

  const isBusy = exporting || pausing || reactivating || deleting;

  async function handleExport() {
    setErrorText('');
    setExporting(true);
    try {
      await onDownloadData();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'could not export your data right now.');
    } finally {
      setExporting(false);
    }
  }

  async function handlePause() {
    setErrorText('');
    setPausing(true);
    try {
      await onDeactivateAccount();
      onClose();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'could not pause your account right now.');
    } finally {
      setPausing(false);
    }
  }

  async function handleReactivate() {
    setErrorText('');
    setReactivating(true);
    try {
      await onReactivateAccount();
      setConfirmPause(false);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'could not reactivate your account right now.',
      );
    } finally {
      setReactivating(false);
    }
  }

  async function handlePermanentDelete(event: React.FormEvent) {
    event.preventDefault();
    if (deletePhrase.trim().toLowerCase() !== 'delete') return;
    setErrorText('');
    setDeleting(true);
    try {
      await onDeleteAccountPermanently();
      onClose();
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'could not delete your account. please confirm google verification when prompted.',
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isBusy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="account & data controls"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-[0_24px_65px_rgba(0,0,0,0.75)]"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#2A2E2B]">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl text-[#E8DCE0]">account &amp; data</h2>
            <p className="text-xs text-[#B4A4C9]">
              @{handle}
              {userEmail ? ` · ${userEmail}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="close account and data settings"
            className="p-1 text-[#C7B6D4] hover:text-[#D6A586] disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Save your data */}
        <section className="p-4 bg-[#161210] border border-[#6F4B3B]/45 rounded-xs space-y-3">
          <div className="flex items-start gap-3">
            <Download className="w-4 h-4 text-[#D6A586] shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <h3 className="text-sm font-medium text-[#E8DCE0]">save your data</h3>
              <p className="text-xs text-[#C7B6D4] leading-relaxed">
                download a copy of your profile, listening counts, playlists, daily routine calendar,
                journal entries, vision board cards, glow-up logs, feed posts, and custom requests as
                a readable html file.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleExport}
              className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs disabled:opacity-45 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{exporting ? 'preparing backup...' : 'download my data'}</span>
            </button>
          </div>
        </section>

        {/* 2. Temporarily remove / pause account */}
        <section className="p-4 bg-[#161210] border border-[#6F4B3B]/45 rounded-xs space-y-3">
          <div className="flex items-start gap-3">
            {isDeactivated ? (
              <RotateCcw className="w-4 h-4 text-[#D6A586] shrink-0 mt-0.5" />
            ) : (
              <EyeOff className="w-4 h-4 text-[#C7B6D4] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 flex-1">
              <h3 className="text-sm font-medium text-[#E8DCE0]">
                {isDeactivated ? 'account is temporarily removed' : 'temporarily remove account'}
              </h3>
              <p className="text-xs text-[#C7B6D4] leading-relaxed">
                {isDeactivated
                  ? 'your public profile and feed posts are currently hidden from everyone. reactivate whenever you are ready to come back.'
                  : 'hides your public profile and feed posts from other users and signs you out. your playlists, journal, calendar streak, and vision board stay safely saved until you sign back in and reactivate.'}
              </p>
            </div>
          </div>

          {isDeactivated ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleReactivate}
                className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs disabled:opacity-45 cursor-pointer"
              >
                {reactivating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>{reactivating ? 'reactivating...' : 'reactivate account'}</span>
              </button>
            </div>
          ) : !confirmPause ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  setConfirmPause(true);
                }}
                className="px-4 py-2 text-xs bg-[#2A2E2B] border border-[#6F4B3B]/60 text-[#E8DCE0] hover:border-[#D6A586] hover:text-[#D6A586] transition-colors rounded-xs disabled:opacity-45 cursor-pointer"
              >
                temporarily remove account
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#2A2E2B] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#D6A586]">
                hide profile &amp; sign out now?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmPause(false)}
                  className="px-3 py-1.5 text-xs bg-[#2A2E2B] text-[#C7B6D4] hover:text-[#E8DCE0] rounded-xs cursor-pointer"
                >
                  cancel
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handlePause}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#D6A586] text-[#161210] hover:opacity-90 rounded-xs inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  {pausing && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{pausing ? 'pausing...' : 'confirm pause'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3. Permanently remove account */}
        <section className="p-4 bg-[#161210] border border-[#9E4F4F]/55 rounded-xs space-y-3">
          <div className="flex items-start gap-3">
            <Trash2 className="w-4 h-4 text-[#E39B9B] shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <h3 className="text-sm font-medium text-[#E8DCE0]">permanently remove account</h3>
              <p className="text-xs text-[#C7B6D4] leading-relaxed">
                permanently deletes your sign-in account along with your profile, playlists, daily
                routine logs, journal entries, vision board cards, glow-up logs, feed posts, and
                pending requests. this cannot be undone.
              </p>
            </div>
          </div>

          {!confirmDeleteOpen ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setConfirmPause(false);
                  setConfirmDeleteOpen(true);
                }}
                className="px-4 py-2 text-xs bg-[#2A1D1D] border border-[#9E4F4F]/65 text-[#F1C4C4] hover:bg-[#3A2323] transition-colors rounded-xs disabled:opacity-45 cursor-pointer"
              >
                permanently delete account
              </button>
            </div>
          ) : (
            <form
              onSubmit={handlePermanentDelete}
              className="pt-3 border-t border-[#2A2E2B] space-y-3"
            >
              <div className="flex items-start gap-2 text-[11px] text-[#F1C4C4]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  if you want a copy first,{' '}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleExport}
                    className="underline underline-offset-4 hover:text-[#D6A586] cursor-pointer"
                  >
                    download your data now
                  </button>
                  . google may ask you to confirm your sign-in popup before deleting.
                </span>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#B4A4C9]">
                  type <strong className="text-[#E8DCE0]">delete</strong> to confirm permanent
                  removal
                </span>
                <input
                  type="text"
                  value={deletePhrase}
                  onChange={(event) => setDeletePhrase(event.target.value)}
                  placeholder="delete"
                  autoComplete="off"
                  className="w-full px-3 py-2 text-xs bg-[#1D1C1A] text-[#E8DCE0] placeholder:text-[#B4A4C9]/45 border border-[#9E4F4F]/55 focus:border-[#E39B9B] rounded-xs outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setConfirmDeleteOpen(false);
                    setDeletePhrase('');
                  }}
                  className="px-3 py-1.5 text-xs bg-[#2A2E2B] text-[#C7B6D4] hover:text-[#E8DCE0] rounded-xs cursor-pointer"
                >
                  cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy || deletePhrase.trim().toLowerCase() !== 'delete'}
                  className="px-4 py-1.5 text-xs font-medium bg-[#B84A4A] text-white hover:bg-[#9E3D3D] rounded-xs inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  {deleting && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>
                    {deleting ? 'deleting account...' : 'confirm permanent delete'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>

        {errorText && <p className="text-xs text-[#F1C4C4]">{errorText}</p>}
      </div>
    </div>
  );
}
