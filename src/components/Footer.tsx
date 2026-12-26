import { ExternalLink, Mail } from 'lucide-react';
import { MEDICAL_DISCLAIMER } from '../lib/seedData';
import { CONTACT_EMAIL, INSTAGRAM_PROFILE_URL, YOUTUBE_CHANNEL_URL, type AppView } from '../types';

interface FooterProps {
  onSelectView: (view: AppView) => void;
  dark?: boolean;
}

export function Footer({ onSelectView, dark = false }: FooterProps) {
  return (
    <footer
      className={
        dark
          ? 'border-t border-[#6F4B3B]/45 bg-[#161210] text-[#E8DCE0]'
          : 'border-t border-[#E8E8EA] bg-white mt-24'
      }
    >
      <div className="max-w-6xl mx-auto px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-3">
            <p className={`font-serif italic text-2xl ${dark ? 'text-[#E8DCE0]' : 'text-[#1C1C1E]'}`}>
              sweetener
            </p>
            <p className={`text-sm leading-relaxed max-w-sm ${dark ? 'text-[#C7B6D4]' : 'text-[#52525B]'}`}>
              there are no bounds to what your reality can become with a little sweetness.
            </p>
            {!dark && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                <a
                  href={YOUTUBE_CHANNEL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity"
                >
                  <span>youtube.com/@sweetenershops</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                <a
                  href={INSTAGRAM_PROFILE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity"
                >
                  <span>instagram.com/sweetenershops</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity"
                >
                  <Mail className="w-3 h-3" aria-hidden="true" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
              </div>
            )}
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <p className={`text-xs mb-3 ${dark ? 'text-[#B4A4C9]' : 'text-[#71717A]'}`}>explore</p>
            {([
              { view: 'results', label: 'feed' },
              { view: 'library', label: 'library' },
              { view: 'shop', label: 'shop' },
              { view: 'playlists', label: 'playlists' },
              { view: 'journal', label: 'journal' },
            ] as { view: AppView; label: string }[]).map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => onSelectView(item.view)}
                className={`block transition-colors cursor-pointer ${
                  dark ? 'text-[#C7B6D4] hover:text-[#D6A586]' : 'text-[#52525B] hover:text-[#1C1C1E]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelectView('privacy')}
              className={`block transition-colors cursor-pointer ${
                dark ? 'text-[#C7B6D4] hover:text-[#D6A586]' : 'text-[#52525B] hover:text-[#1C1C1E]'
              }`}
            >
              privacy policy
            </button>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className={`text-xs mb-3 ${dark ? 'text-[#B4A4C9]' : 'text-[#71717A]'}`}>
              safety & intuition
            </p>
            <p className={`text-xs leading-relaxed ${dark ? 'text-[#C7B6D4]' : 'text-[#52525B]'}`}>
              completely safe. trust your intuition. all affirmations are positive.
            </p>
            <p className={`text-xs leading-relaxed ${dark ? 'text-[#B4A4C9]/80' : 'text-[#71717A]'}`}>
              {MEDICAL_DISCLAIMER}
            </p>
          </div>
        </div>

        <div
          className={`mt-12 pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            dark ? 'border-[#2A2E2B] text-[#B4A4C9]' : 'border-[#F2F2F3] text-[#71717A]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span>sweetenershop · est. 2018</span>
            <span aria-hidden="true">·</span>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className={`underline underline-offset-4 transition-colors ${
                dark ? 'hover:text-[#D6A586]' : 'hover:text-[#1C1C1E]'
              }`}
            >
              {CONTACT_EMAIL}
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onSelectView('privacy')}
              className={`underline underline-offset-4 transition-colors cursor-pointer ${
                dark ? 'hover:text-[#D6A586]' : 'hover:text-[#1C1C1E]'
              }`}
            >
              privacy policy
            </button>
          </div>
          <span className={`font-serif italic text-sm ${dark ? 'text-[#D6A586]' : 'text-[#52525B]'}`}>
            get well soon
          </span>
        </div>
      </div>
    </footer>
  );
}
