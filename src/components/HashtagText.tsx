import { Fragment } from 'react';
import { getPostHashtags, normalizeHashtag } from '../types';

interface HashtagStoryProps {
  story: string;
  hashtags?: string[];
  activeHashtag?: string | null;
  onSelectHashtag: (tag: string) => void;
  className?: string;
}

export function HashtagStory({
  story,
  hashtags,
  activeHashtag = null,
  onSelectHashtag,
  className = 'text-sm text-[#E8DCE0]/92 leading-relaxed whitespace-pre-wrap tracking-[0.005em]',
}: HashtagStoryProps) {
  const inlineSeen = new Set<string>();
  const parts = story.split(/(#[a-zA-Z0-9_]{1,30})/g);

  parts.forEach((part) => {
    if (part.startsWith('#')) {
      const clean = normalizeHashtag(part);
      if (clean) inlineSeen.add(clean);
    }
  });

  const allTags = getPostHashtags({ story, hashtags });
  const extraTags = allTags.filter((tag) => !inlineSeen.has(tag));

  return (
    <div className="space-y-2.5">
      <p className={className}>
        {parts.map((part, idx) => {
          if (part.startsWith('#') && part.length > 1) {
            const clean = normalizeHashtag(part);
            if (clean) {
              const isSelected = activeHashtag === clean;
              return (
                <button
                  key={`${clean}-${idx}`}
                  type="button"
                  onClick={() => onSelectHashtag(clean)}
                  className={`inline font-medium hover:underline underline-offset-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-[#E8DCE0] underline'
                      : 'text-[#D6A586] hover:text-[#E8DCE0]'
                  }`}
                >
                  #{clean}
                </button>
              );
            }
          }
          return <Fragment key={idx}>{part}</Fragment>;
        })}
      </p>

      {extraTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {extraTags.map((tag) => {
            const isSelected = activeHashtag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectHashtag(tag)}
                className={`transition-colors hover:underline underline-offset-4 cursor-pointer ${
                  isSelected
                    ? 'text-[#E8DCE0] font-medium underline'
                    : 'text-[#C7B6D4] hover:text-[#D6A586]'
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
