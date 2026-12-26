import { ArrowLeft } from 'lucide-react';
import { CONTACT_EMAIL, type AppView } from '../types';

interface PrivacyViewProps {
  onSelectView: (view: AppView) => void;
}

export const PRIVACY_UPDATED_LABEL = 'legal & trust · updated december 23, 2026';

export const PRIVACY_SECTIONS: { title: string; paragraphs: string[] }[] = [
  {
    title: '1. information you share with us',
    paragraphs: [
      'you can browse the sweetener subliminal catalog, affirmation guides, and approved community results without signing in.',
      'when you sign in with google to unlock personal features, we receive your name, email address, and unique user id solely to create and protect your private space. any playlists, daily routine selections, listen counts, journal entries, attached photos, vision board cards, glow-up logs, and custom subliminal requests you create are saved under your account.',
    ],
  },
  {
    title: '2. journal photos & vision board uploads',
    paragraphs: [
      'photos you upload or link inside your private journal entries and vision board are stored only within your personal account documents. they are never shared publicly, used to train models, or visible to other visitors.',
    ],
  },
  {
    title: '3. pinterest connection',
    paragraphs: [
      'if you choose to connect your pinterest account inside the vision board section, we request read-only permission (boards:read and pins:read) strictly so you can browse your saved boards and add pin images to your private sweetener vision board.',
      'your pinterest access token stays on our server in a temporary, encrypted http-only session cookie and is never exposed in browser storage or shared with third parties. we never post, edit, or delete anything on your pinterest account, and clicking disconnect immediately removes your session.',
    ],
  },
  {
    title: '4. custom orders & paypal checkout',
    paragraphs: [
      'when ordering a paid custom subliminal, checkout is completed directly on paypal via paypal.me. sweetener does not collect, process, or store credit card numbers or banking credentials. optional paypal payment notes you enter on your order card are used strictly so the creator can match and deliver your custom audio.',
    ],
  },
  {
    title: '5. community results archive',
    paragraphs: [
      'if you choose to post a manifestation result to the public archive, only the alias, subliminal title, timeframe, and story you submit are shown publicly. your email address and private journal/vision board data are never displayed.',
    ],
  },
  {
    title: '6. data protection, retention & deletion',
    paragraphs: [
      'private collections (playlists, routine logs, journal entries, vision board cards, and glow-up logs) are protected by per-user security rules so only your signed-in account can read or modify them.',
      'you can delete journal entries, photos, vision board cards, playlists, community results, or pending custom requests at any time directly inside the app, or disconnect pinterest with one click.',
    ],
  },
  {
    title: '7. contact & privacy questions',
    paragraphs: [
      `if you would like your account data removed or have any questions about how sweetener handles your information, please reach out to ${CONTACT_EMAIL}.`,
    ],
  },
];

export function PrivacyView({ onSelectView }: PrivacyViewProps) {
  return (
    <div className="max-w-3xl mx-auto px-6 pt-12 space-y-10">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className="inline-flex items-center gap-1.5 text-xs text-[#71717A] hover:text-[#1C1C1E] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>back to sanctuary</span>
        </button>

        <div className="space-y-2">
          <p className="text-xs text-[#71717A]">{PRIVACY_UPDATED_LABEL}</p>
          <h1 className="font-serif text-[clamp(2.25rem,3.6vw,3.1rem)] text-[#1C1C1E] leading-tight">
            privacy policy
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed max-w-2xl">
            sweetener is built as a quiet, private space for your mindset work. this policy explains
            what information we store, how optional integrations like google sign-in and pinterest
            work, and how you stay in control of your data.
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E8E8EA] divide-y divide-[#F2F2F3]">
        {PRIVACY_SECTIONS.map((section) => (
          <section key={section.title} className="p-6 md:p-8 space-y-3">
            <h2 className="font-serif text-xl text-[#1C1C1E]">{section.title}</h2>
            <div className="space-y-2.5">
              {section.paragraphs.map((text, idx) => (
                <p key={idx} className="text-sm text-[#52525B] leading-relaxed">
                  {text}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
