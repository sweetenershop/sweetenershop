import { useEffect, useState } from 'react';
import { Feather } from 'lucide-react';

interface FeatherImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  aspectClass?: string;
  feathered?: boolean;
  tinted?: boolean;
  className?: string;
  imgClassName?: string;
}

export function FeatherImage({
  src,
  fallbackSrc,
  alt,
  aspectClass = 'aspect-video',
  feathered = true,
  tinted = true,
  className = '',
  imgClassName = '',
}: FeatherImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrentSrc(src);
    setFailed(false);
  }, [src, fallbackSrc]);

  function handleError() {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      return;
    }
    setFailed(true);
  }

  if (!currentSrc || failed) {
    return (
      <div
        className={`${aspectClass} bg-gradient-to-br from-[#FFFFFF] via-[#F2F2F3] to-[#E8E8EA] flex flex-col items-center justify-center gap-2 text-[#71717A] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Feather className="w-5 h-5 stroke-[1.25] text-[#A1A1AA]" aria-hidden="true" />
        <span className="font-serif italic text-sm text-[#52525B] line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <div
      className={`${aspectClass} ${tinted ? 'themed-photo' : ''} ${feathered ? 'feather-frame' : 'overflow-hidden bg-white'} ${className}`}
    >
      <img
        src={currentSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={handleError}
        className={`w-full h-full object-cover grayscale contrast-[0.98] transition-[transform,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${imgClassName}`}
      />
    </div>
  );
}
