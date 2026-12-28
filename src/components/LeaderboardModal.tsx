import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  computeFullListenLeaderboard,
  formatMonthKeyLabel,
  getNextMonthlyPrizeCountdown,
  isCreatorProfile,
  isValidJournalPhotoUrl,
  isVerifiedProfile,
  LISTEN_RANK_META,
  type MonthlyWinner,
  type PublicProfile,
} from '../types';
import { RankedAvatar } from './RankedAvatar';
import { VerifiedBadge } from './VerifiedBadge';

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  profilesByUid: Record<string, PublicProfile>;
  monthlyWinners?: MonthlyWinner[];
  currentUid: string | null;
  onOpenUserProfile: (targetUid: string) => void;
}

export function LeaderboardModal({
  open,
  onClose,
  profilesByUid,
  monthlyWinners = [],
  currentUid,
  onOpenUserProfile,
}: LeaderboardModalProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const allEntries = useMemo(
    () => computeFullListenLeaderboard(profilesByUid),
    [profilesByUid],
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    if (!q) return allEntries;
    return allEntries.filter((entry) => {
      const name = (entry.profile.displayName || '').toLowerCase();
      const handle = (entry.profile.handle || '').toLowerCase();
      return name.includes(q) || handle.includes(q);
    });
  }, [allEntries, searchQuery]);

  if (!open) return null;

  const { daysLeft, nextDateLabel } = getNextMonthlyPrizeCountdown();
  const daysLeftLabel = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  const latestWinner = monthlyWinners[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="full listen leaderboard"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.72)]"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#2A2E2B] space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] text-[#B4A4C9] tabular-nums">
                all listeners ({allEntries.length})
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#E8DCE0] leading-tight">
                listen leaderboard
              </h2>
              <p className="text-xs text-[#F3CF7A] leading-relaxed">
                1st place wins a free express subliminal ($10 value) on the 1st of each month.
              </p>
              <p className="text-xs text-[#E8DCE0]/85 tabular-nums">
                <span className="font-medium text-[#F3CF7A]">{daysLeftLabel}</span> · prize awarded{' '}
                {nextDateLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="close leaderboard"
              className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] hover:bg-[#2A2E2B] rounded-xs transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {latestWinner && (
            <div className="text-[11px] text-[#C7B6D4] bg-[#161210]/70 border border-[#6F4B3B]/40 rounded-xs px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span>latest winner ({formatMonthKeyLabel(latestWinner.monthKey)})</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUserProfile(latestWinner.winnerUid);
                }}
                className="font-medium text-[#F3CF7A] hover:underline underline-offset-4 cursor-pointer"
              >
                @{latestWinner.winnerHandle || latestWinner.winnerDisplayName} — free express prize
              </button>
            </div>
          )}

          {allEntries.length > 4 && (
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-[#B4A4C9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="search listeners by name or @handle..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#161210] border border-[#6F4B3B]/50 focus:border-[#D6A586] text-[#E8DCE0] placeholder:text-[#B4A4C9]/60 rounded-xs outline-none"
              />
            </label>
          )}
        </div>

        {/* Scrollable user rankings list */}
        <div className="overflow-y-auto flex-1 divide-y divide-[#2A2E2B]">
          {filteredEntries.length === 0 ? (
            <p className="p-10 text-center text-xs text-[#B4A4C9]">
              {allEntries.length === 0
                ? 'no listeners on the leaderboard yet.'
                : 'no listeners match that search.'}
            </p>
          ) : (
            filteredEntries.map((entry) => {
              const displayName = entry.profile.displayName || 'sweetener listener';
              const handle = entry.profile.handle || '';
              const avatarSrc =
                entry.profile.avatarUrl && isValidJournalPhotoUrl(entry.profile.avatarUrl)
                  ? entry.profile.avatarUrl
                  : '';
              const isSelf = Boolean(currentUid && entry.uid === currentUid);
              const isCreator = isCreatorProfile(entry.profile);
              const meta = entry.medalRank ? LISTEN_RANK_META[entry.medalRank] : null;

              return (
                <button
                  key={entry.uid}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUserProfile(entry.uid);
                  }}
                  className="w-full px-5 sm:px-6 py-3 flex items-center gap-3.5 text-left hover:bg-[#2A2E2B]/65 transition-colors cursor-pointer group"
                >
                  <span
                    className={`w-7 text-center text-xs font-medium tabular-nums shrink-0 ${
                      meta ? meta.textClass : 'text-[#B4A4C9]'
                    }`}
                  >
                    #{entry.position}
                  </span>

                  <RankedAvatar
                    src={avatarSrc}
                    alt={displayName}
                    initial={displayName.slice(0, 1).toLowerCase()}
                    rank={entry.medalRank}
                    size={entry.medalRank ? 'md' : 'sm'}
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-sm font-medium text-[#E8DCE0] group-hover:text-[#D6A586] transition-colors inline-flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{displayName}</span>
                        {isVerifiedProfile(entry.profile) && (
                          <VerifiedBadge
                            kind={isCreator ? 'creator' : 'verified'}
                            size="xs"
                          />
                        )}
                      </p>
                      {isSelf && (
                        <span className="text-[10px] text-[#D6A586] border border-[#D6A586]/50 px-1.5 py-0.5 rounded-xs leading-none shrink-0">
                          you
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs min-w-0">
                      {handle && <span className="text-[#C7B6D4] truncate">@{handle}</span>}
                      {meta ? (
                        <>
                          {handle && (
                            <span aria-hidden="true" className="text-[#6F4B3B]">
                              ·
                            </span>
                          )}
                          <span className={`text-[11px] font-medium shrink-0 ${meta.textClass}`}>
                            {meta.shortLabel} place
                          </span>
                        </>
                      ) : isCreator ? (
                        <>
                          {handle && (
                            <span aria-hidden="true" className="text-[#6F4B3B]">
                              ·
                            </span>
                          )}
                          <span className="text-[11px] text-[#B4A4C9] shrink-0">
                            creator · no badge or prize
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p
                      className={`text-sm font-medium ${
                        meta ? meta.textClass : 'text-[#E8DCE0]'
                      }`}
                    >
                      {entry.totalListens}
                    </p>
                    <p className="text-[10px] text-[#B4A4C9]">
                      {entry.totalListens === 1 ? 'listen' : 'listens'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
