import { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import {
  ARE_OVER_HAVE_PHILOSOPHY,
  CHANNEL_POEM,
  FALLBACK_ARTWORK_BY_ID,
  MEDICAL_DISCLAIMER,
} from '../lib/seedData';
import {
  INSTAGRAM_PROFILE_URL,
  SUBLIMINAL_CATEGORIES,
  YOUTUBE_CHANNEL_URL,
  type AppView,
  type Subliminal,
  type SubliminalCategory,
} from '../types';
import { FeatherImage } from './FeatherImage';

interface LibraryViewProps {
  subliminals: Subliminal[];
  loading: boolean;
  onSelectSubliminal: (subliminal: Subliminal) => void;
  onNavigate: (view: AppView) => void;
}

export function LibraryView({
  subliminals,
  loading,
  onSelectSubliminal,
  onNavigate,
}: LibraryViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | SubliminalCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subliminals.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.benefits.some((b) => b.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [subliminals, selectedCategory, searchQuery]);

  function scrollToCatalog() {
    const target = document.getElementById('subliminal-catalog');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="max-w-6xl mx-auto px-6">
      {/* Banner whisper echoing @sweetenershop inverted header */}
      <div className="pt-8 pb-4 text-center">
        <p
          aria-hidden="true"
          className="font-serif text-sm tracking-[0.06em] text-[#52525B] select-none inline-block rotate-180"
        >
          get well soon
        </p>
      </div>

      {/* Balanced 2-column editorial hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch pt-4 pb-16 border-b border-[#E8E8EA]">
        <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-4">
          <div className="space-y-6">
            <p className="text-xs text-[#71717A]">
              @sweetenershop · subliminalmaker shop
            </p>
            <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.06] tracking-[-0.02em] text-[#1C1C1E]">
              there are no bounds to what your reality can become with a little{' '}
              <span className="italic">sweetness.</span>
            </h1>
            <div className="space-y-0.5 text-sm text-[#52525B] leading-relaxed border-t border-[#E8E8EA] pt-5 max-w-md">
              {CHANNEL_POEM.map((line) => (
                <p key={line} className="font-serif italic text-[17px] leading-snug text-[#52525B]">
                  {line}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="px-6 py-3 text-sm font-medium bg-[#1C1C1E] text-[#FAFAFA] hover:bg-[#323236] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>browse subliminals</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="text-sm text-[#1C1C1E] underline underline-offset-4 hover:opacity-70 transition-opacity whitespace-nowrap cursor-pointer"
            >
              request a custom track
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full border border-[#E8E8EA] bg-white p-3">
            <div className="grid grid-cols-2 grid-rows-2 gap-3 h-full min-h-[340px] lg:min-h-[420px]">
              <FeatherImage
                src="/assets/aistudio/___1__e565e167.jpeg"
                alt="ethereal cloud portrait aesthetic"
                aspectClass="aspect-square lg:aspect-auto lg:h-full"
                feathered={false}
                imgClassName="hover:scale-[1.03]"
              />
              <FeatherImage
                src="/assets/aistudio/___80__ddde9f50.jpeg"
                alt="sweetener finger tattoo"
                aspectClass="aspect-square lg:aspect-auto lg:h-full"
                feathered={false}
                imgClassName="hover:scale-[1.03]"
              />
              <FeatherImage
                src="/assets/aistudio/___81__93e2d8fd.jpeg"
                alt="sweetener now playing card"
                aspectClass="aspect-square lg:aspect-auto lg:h-full"
                feathered={false}
                imgClassName="hover:scale-[1.03]"
              />
              <FeatherImage
                src="/assets/aistudio/sweetener_ariana_grande_aesthetic_9177c9fe.jpeg"
                alt="cloud maker and dream dust shimmer palette"
                aspectClass="aspect-square lg:aspect-auto lg:h-full"
                feathered={false}
                imgClassName="hover:scale-[1.03]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quiet channel metrics strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-8 border-b border-[#E8E8EA] text-sm">
        <div>
          <p className="text-xs text-[#71717A]">community roots</p>
          <p className="font-serif text-2xl text-[#1C1C1E] tabular-nums mt-1">since 2018</p>
        </div>
        <div>
          <p className="text-xs text-[#71717A]">library tracks</p>
          <p className="font-serif text-2xl text-[#1C1C1E] tabular-nums mt-1">
            {subliminals.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71717A]">affirmation tone</p>
          <p className="font-serif text-2xl text-[#1C1C1E] mt-1">100% positive</p>
        </div>
        <div>
          <p className="text-xs text-[#71717A]">youtube &amp; instagram</p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-1">
            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noreferrer"
              className="font-serif text-xl text-[#1C1C1E] hover:opacity-70 transition-opacity inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>@sweetenershop</span>
              <ExternalLink className="w-3 h-3 text-[#71717A]" />
            </a>
            <a
              href={INSTAGRAM_PROFILE_URL}
              target="_blank"
              rel="noreferrer"
              className="font-serif text-xl text-[#1C1C1E] hover:opacity-70 transition-opacity inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>@sweetenershops</span>
              <ExternalLink className="w-3 h-3 text-[#71717A]" />
            </a>
          </div>
        </div>
      </div>

      {/* Subliminal Catalog */}
      <section id="subliminal-catalog" className="pt-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <h2 className="font-serif text-3xl text-[#1C1C1E]">subliminal library</h2>
            <p className="text-sm text-[#52525B]">
              open any release for its youtube player, full benefits list, and affirmation sheet.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="search tracks or benefits..."
              aria-label="search subliminals"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D4D4D8] text-[#1C1C1E] placeholder:text-[#A1A1AA] focus:border-[#1C1C1E] outline-none"
            />
          </div>
        </div>

        {/* Interactive segmented filter tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] overflow-x-auto max-w-full w-fit">
          {(['all', ...SUBLIMINAL_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-white text-[#1C1C1E] font-medium shadow-xs'
                  : 'text-[#71717A] hover:text-[#1C1C1E]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((slot) => (
              <div key={slot} className="bg-white border border-[#E8E8EA] p-4 space-y-3 animate-pulse">
                <div className="aspect-video bg-[#F2F2F3]" />
                <div className="h-4 w-1/3 bg-[#F2F2F3]" />
                <div className="h-5 w-4/5 bg-[#F2F2F3]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E8E8EA] py-16 px-6 text-center space-y-2">
            <p className="font-serif italic text-2xl text-[#1C1C1E]">no tracks match yet</p>
            <p className="text-sm text-[#71717A]">
              try clearing your search or switching back to all categories.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSubliminal(item)}
                className="group text-left bg-white border border-[#E8E8EA] hover:border-[#1C1C1E]/40 transition-all duration-200 hover:-translate-y-0.5 flex flex-col cursor-pointer"
              >
                <div className="p-3 pb-0">
                  <FeatherImage
                    src={item.thumbnailUrl}
                    fallbackSrc={FALLBACK_ARTWORK_BY_ID[item.id]}
                    alt={item.title}
                    aspectClass="aspect-video"
                    feathered={!item.thumbnailUrl.includes('i.ytimg.com')}
                    imgClassName="group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#71717A]">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.durationLabel}</span>
                    </div>
                    <h3 className="font-serif text-[22px] leading-snug text-[#1C1C1E]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#52525B] leading-relaxed line-clamp-2">
                      {item.tagline}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#F2F2F3] flex items-center justify-between text-xs text-[#71717A]">
                    <span>{item.affirmations.length} affirmations</span>
                    <span className="text-[#1C1C1E] group-hover:translate-x-0.5 transition-transform">
                      open sheet →
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Quiet creator story section */}
      <section className="mt-24 pt-14 border-t border-[#E8E8EA] grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-2">
          <p className="text-xs text-[#71717A]">about the maker</p>
          <h2 className="font-serif text-3xl text-[#1C1C1E] leading-tight">
            crafted gently for your glow-up journey.
          </h2>
        </div>
        <div className="md:col-span-7 space-y-4 text-sm text-[#52525B] leading-relaxed">
          <p>{ARE_OVER_HAVE_PHILOSOPHY}</p>
          <p>
            join me on my subliminal glow-up journey as i use my own subliminals. have been a
            subliminal maker for five years on my own on-and-off. joined the subliminal world
            2018 !
          </p>
          <p className="text-xs text-[#71717A] pt-2 border-t border-[#E8E8EA]">
            {MEDICAL_DISCLAIMER}
          </p>
        </div>
      </section>
    </div>
  );
}
