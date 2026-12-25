import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, Settings2, Shield, User as UserIcon, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  isValidJournalPhotoUrl,
  type AppView,
  type ListenRank,
  type PublicProfile,
} from '../types';
import { RankedAvatar } from './RankedAvatar';

interface NavbarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  user: User | null;
  publicProfile: PublicProfile | null;
  listenRank?: ListenRank;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenOwnProfile: () => void;
  onOpenAccountData: () => void;
  onOpenStudio: () => void;
  darkOverride?: boolean;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'results', label: 'feed' },
  { id: 'library', label: 'library' },
  { id: 'shop', label: 'shop' },
  { id: 'playlists', label: 'playlists' },
  { id: 'journal', label: 'journal' },
];

export function Navbar({
  activeView,
  onSelectView,
  user,
  publicProfile,
  listenRank,
  isAdmin,
  onSignIn,
  onSignOut,
  onOpenOwnProfile,
  onOpenAccountData,
  onOpenStudio,
  darkOverride = false,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    if (accountOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountOpen]);

  const firstName =
    publicProfile?.handle ||
    user?.displayName?.split(' ')[0]?.toLowerCase() ||
    user?.email?.split('@')[0]?.toLowerCase() ||
    'profile';

  const avatarSrc =
    publicProfile?.avatarUrl && isValidJournalPhotoUrl(publicProfile.avatarUrl)
      ? publicProfile.avatarUrl
      : '';

  const isDarkFilm = darkOverride || activeView === 'results' || activeView === 'profile';

  return (
    <header
      className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors ${
        isDarkFilm
          ? 'bg-[#161210]/92 border-[#6F4B3B]/45 text-[#E8DCE0]'
          : 'bg-[#FAFAFA]/92 border-[#E8E8EA]'
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectView('results');
            setMobileOpen(false);
          }}
          className={`font-serif italic text-[26px] leading-none tracking-[-0.01em] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer ${
            isDarkFilm ? 'text-[#E8DCE0]' : 'text-[#1C1C1E]'
          }`}
        >
          sweetener
        </button>

        {/* Zone 2: 5 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm" aria-label="primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkFilm
                    ? isActive
                      ? 'text-[#E8DCE0] font-medium'
                      : 'text-[#C7B6D4] hover:text-[#D6A586]'
                    : isActive
                      ? 'text-[#1C1C1E] font-medium'
                      : 'text-[#71717A] hover:text-[#1C1C1E]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className={`absolute left-0 right-0 -bottom-[2px] h-[1px] ${
                      isDarkFilm ? 'bg-[#D6A586]' : 'bg-[#1C1C1E]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Signed-in profile + account menu */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="relative flex items-center" ref={menuRef}>
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenOwnProfile();
                }}
                aria-label="open my profile"
                className={`flex items-center gap-2 pl-2 pr-3 py-1.5 text-xs font-medium border border-r-0 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkFilm
                    ? activeView === 'profile'
                      ? 'bg-[#2A2E2B] text-[#E8DCE0] border-[#D6A586]/80'
                      : 'bg-[#1D1C1A] text-[#E8DCE0] border-[#6F4B3B]/60 hover:border-[#D6A586]'
                    : 'bg-white text-[#1C1C1E] border-[#D4D4D8] hover:border-[#1C1C1E]'
                }`}
              >
                <RankedAvatar
                  src={avatarSrc}
                  alt={firstName}
                  initial={firstName.slice(0, 1).toLowerCase()}
                  rank={listenRank}
                  size="xs"
                  unrankedClassName={
                    avatarSrc
                      ? `w-5 h-5 ${isDarkFilm ? '' : 'grayscale'}`
                      : `w-5 h-5 text-[11px] ${
                          isDarkFilm
                            ? 'bg-[#2A2E2B] text-[#D6A586]'
                            : 'bg-[#F2F2F3] text-[#1C1C1E]'
                        }`
                  }
                />
                <span className="max-w-[96px] truncate">{firstName}</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-label="account menu"
                className={`px-2 py-2 border transition-colors cursor-pointer ${
                  isDarkFilm
                    ? 'border-[#6F4B3B]/60 bg-[#1D1C1A] hover:border-[#D6A586] text-[#C7B6D4] hover:text-[#E8DCE0]'
                    : 'border-[#D4D4D8] bg-white hover:border-[#1C1C1E] text-[#71717A] hover:text-[#1C1C1E]'
                }`}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {accountOpen && (
                <div
                  className={`absolute right-0 top-full mt-2 w-56 border py-1.5 z-50 shadow-[0_18px_45px_rgba(0,0,0,0.45)] ${
                    isDarkFilm
                      ? 'bg-[#1D1C1A] border-[#6F4B3B]/60 text-[#E8DCE0]'
                      : 'bg-white border-[#E8E8EA]'
                  }`}
                >
                  <div
                    className={`px-4 py-2.5 border-b ${
                      isDarkFilm ? 'border-[#2A2E2B]' : 'border-[#F2F2F3]'
                    }`}
                  >
                    <p
                      className={`text-xs font-medium truncate ${
                        isDarkFilm ? 'text-[#E8DCE0]' : 'text-[#1C1C1E]'
                      }`}
                    >
                      {publicProfile?.displayName || user.displayName || 'sweetener listener'}
                    </p>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        isDarkFilm ? 'text-[#B4A4C9]' : 'text-[#71717A]'
                      }`}
                    >
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenOwnProfile();
                    }}
                    className={`w-full px-4 py-2.5 text-left text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isDarkFilm
                        ? 'text-[#E8DCE0] hover:bg-[#2A2E2B]'
                        : 'text-[#1C1C1E] hover:bg-[#F2F2F3]'
                    }`}
                  >
                    <UserIcon
                      className={`w-3.5 h-3.5 ${isDarkFilm ? 'text-[#D6A586]' : 'text-[#52525B]'}`}
                    />
                    <span>my profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenAccountData();
                    }}
                    className={`w-full px-4 py-2.5 text-left text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isDarkFilm
                        ? 'text-[#E8DCE0] hover:bg-[#2A2E2B]'
                        : 'text-[#1C1C1E] hover:bg-[#F2F2F3]'
                    }`}
                  >
                    <Shield
                      className={`w-3.5 h-3.5 ${isDarkFilm ? 'text-[#D6A586]' : 'text-[#52525B]'}`}
                    />
                    <span>account &amp; data</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenStudio();
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                        isDarkFilm
                          ? 'text-[#E8DCE0] hover:bg-[#2A2E2B]'
                          : 'text-[#1C1C1E] hover:bg-[#F2F2F3]'
                      }`}
                    >
                      <Settings2
                        className={`w-3.5 h-3.5 ${isDarkFilm ? 'text-[#D6A586]' : 'text-[#52525B]'}`}
                      />
                      <span>creator studio</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onSignOut();
                    }}
                    className={`w-full px-4 py-2.5 text-left text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isDarkFilm
                        ? 'text-[#C7B6D4] hover:text-[#E8DCE0] hover:bg-[#2A2E2B]'
                        : 'text-[#52525B] hover:text-[#1C1C1E] hover:bg-[#F2F2F3]'
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkFilm
                  ? 'bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586]'
                  : 'bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236]'
              }`}
            >
              sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`md:hidden p-2 transition-colors ${
              isDarkFilm ? 'text-[#E8DCE0] hover:bg-[#2A2E2B]' : 'text-[#1C1C1E] hover:bg-[#F2F2F3]'
            }`}
            aria-label={mobileOpen ? 'close menu' : 'open menu'}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Compact mobile nav drawer */}
      {mobileOpen && (
        <nav
          className={`md:hidden border-t px-6 py-4 flex flex-col gap-3 ${
            isDarkFilm ? 'border-[#6F4B3B]/45 bg-[#1D1C1A]' : 'border-[#E8E8EA] bg-white'
          }`}
          aria-label="mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  setMobileOpen(false);
                }}
                className={`text-left py-1.5 text-sm transition-colors ${
                  isDarkFilm
                    ? isActive
                      ? 'text-[#D6A586] font-medium'
                      : 'text-[#C7B6D4]'
                    : isActive
                      ? 'text-[#1C1C1E] font-medium'
                      : 'text-[#71717A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {user && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenOwnProfile();
                }}
                className={`text-left py-1.5 text-sm border-t pt-3 ${
                  isDarkFilm
                    ? activeView === 'profile'
                      ? 'border-[#2A2E2B] text-[#D6A586] font-medium'
                      : 'border-[#2A2E2B] text-[#E8DCE0]'
                    : 'border-[#F2F2F3] text-[#52525B]'
                }`}
              >
                my profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAccountData();
                }}
                className={`text-left py-1.5 text-sm ${
                  isDarkFilm ? 'text-[#C7B6D4]' : 'text-[#52525B]'
                }`}
              >
                account &amp; data
              </button>
            </>
          )}
          {user && isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenStudio();
              }}
              className={`text-left py-1.5 text-sm border-t pt-3 ${
                isDarkFilm ? 'border-[#2A2E2B] text-[#D6A586]' : 'border-[#F2F2F3] text-[#1C1C1E]'
              }`}
            >
              creator studio
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
