import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import {
  FEED_CATEGORIES,
  FIELD_LIMITS,
  isValidJournalPhotoUrl,
  mergePostHashtags,
  type CommunityResult,
  type FeedCategory,
  type ModeratedUser,
  type PublicProfile,
  type Subliminal,
} from '../types';
import { compressImageFileToDataUrl } from '../lib/imageUtils';

interface FeedPostPayload {
  alias: string;
  authorHandle: string;
  authorAvatarUrl: string;
  subliminalTitle: string;
  category: FeedCategory;
  timeframe: string;
  story: string;
  imageUrl: string;
  hashtags: string[];
}

interface FeedPostModalProps {
  open: boolean;
  onClose: () => void;
  editingPost?: CommunityResult | null;
  isSignedIn: boolean;
  currentProfile: PublicProfile | null;
  moderationStatus?: ModeratedUser | null;
  subliminals: Subliminal[];
  onRequireSignIn: () => void;
  onShareResult: (payload: FeedPostPayload) => Promise<boolean>;
  onUpdateResult?: (resultId: string, payload: FeedPostPayload) => Promise<boolean>;
  onPostSuccess?: () => void;
}

export function FeedPostModal({
  open,
  onClose,
  editingPost = null,
  isSignedIn,
  currentProfile,
  moderationStatus = null,
  subliminals,
  onRequireSignIn,
  onShareResult,
  onUpdateResult,
  onPostSuccess,
}: FeedPostModalProps) {
  const isEditing = Boolean(editingPost);
  const [alias, setAlias] = useState(currentProfile?.displayName || '');
  const [subTitle, setSubTitle] = useState('');
  const [shareCat, setShareCat] = useState<FeedCategory>('general');
  const [timeframe, setTimeframe] = useState('');
  const [story, setStory] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [sharing, setSharing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingPost) {
      setAlias(editingPost.alias || currentProfile?.displayName || '');
      setSubTitle(editingPost.subliminalTitle || '');
      setShareCat(editingPost.category || 'general');
      setTimeframe(editingPost.timeframe || '');
      setStory(editingPost.story || '');
      setHashtagsInput((editingPost.hashtags || []).map((t) => `#${t}`).join(' '));
      setPostImageUrl(editingPost.imageUrl || '');
      setPhotoError('');
    } else {
      setAlias(currentProfile?.displayName || '');
      setSubTitle('');
      setShareCat('general');
      setTimeframe('');
      setStory('');
      setHashtagsInput('');
      setPostImageUrl('');
      setPhotoError('');
    }
  }, [open, editingPost, currentProfile]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setProcessingPhoto(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (!isValidJournalPhotoUrl(dataUrl)) {
        throw new Error('unsupported image format.');
      }
      setPostImageUrl(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'could not attach photo.');
    } finally {
      setProcessingPhoto(false);
      event.target.value = '';
    }
  }

  async function handleShare(event: React.FormEvent) {
    event.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (moderationStatus) {
      return;
    }
    const cleanAlias = (alias || currentProfile?.displayName || '').trim();
    if (!cleanAlias || !story.trim() || sharing || processingPhoto) {
      return;
    }
    setSharing(true);
    try {
      const hashtags = mergePostHashtags(story, hashtagsInput);
      const payload: FeedPostPayload = {
        alias: cleanAlias.slice(0, FIELD_LIMITS.alias),
        authorHandle: (currentProfile?.handle || '').slice(0, FIELD_LIMITS.handle),
        authorAvatarUrl:
          currentProfile?.avatarUrl && isValidJournalPhotoUrl(currentProfile.avatarUrl)
            ? currentProfile.avatarUrl
            : '',
        subliminalTitle: subTitle.trim().slice(0, 120),
        category: shareCat,
        timeframe: timeframe.trim().slice(0, FIELD_LIMITS.timeframe),
        story: story.trim().slice(0, FIELD_LIMITS.story),
        imageUrl: postImageUrl && isValidJournalPhotoUrl(postImageUrl) ? postImageUrl : '',
        hashtags,
      };
      const saved =
        editingPost && onUpdateResult
          ? await onUpdateResult(editingPost.id, payload)
          : await onShareResult(payload);
      if (!saved) {
        return;
      }
      setSubTitle('');
      setTimeframe('');
      setStory('');
      setHashtagsInput('');
      setPostImageUrl('');
      setPhotoError('');
      onClose();
      onPostSuccess?.();
    } finally {
      setSharing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'edit feed post' : 'new feed post'}
    >
      <form
        onSubmit={handleShare}
        onClick={(event) => event.stopPropagation()}
        className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-[0_24px_65px_rgba(0,0,0,0.7)] my-auto"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#2A2E2B]">
          <div className="flex items-center gap-3 min-w-0">
            {currentProfile?.avatarUrl && isValidJournalPhotoUrl(currentProfile.avatarUrl) ? (
              <img
                src={currentProfile.avatarUrl}
                alt={currentProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93] shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#2A2E2B] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-sm text-[#D6A586] shrink-0">
                {(alias || currentProfile?.displayName || 's').slice(0, 1).toLowerCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E8DCE0] truncate">
                {isSignedIn
                  ? currentProfile?.displayName || alias || 'sweetener listener'
                  : isEditing
                    ? 'edit post'
                    : 'new post'}
              </p>
              <p className="text-[11px] text-[#B4A4C9] truncate">
                {isEditing
                  ? currentProfile?.handle
                    ? `@${currentProfile.handle} · editing post`
                    : 'editing post'
                  : isSignedIn && currentProfile?.handle
                    ? `@${currentProfile.handle} · visible publicly`
                    : 'your email stays private'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] text-[#B4A4C9] tabular-nums">
              {story.length}/{FIELD_LIMITS.story}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="close post popup"
              className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {moderationStatus && (
          <div className="bg-[#161210] border border-[#D6A586]/60 rounded-xs px-3.5 py-2.5 text-xs text-[#E8DCE0] space-y-0.5">
            <p className="font-medium text-[#D6A586]">
              posting is restricted ({moderationStatus.status})
            </p>
            <p className="text-[#C7B6D4]">{moderationStatus.reason}</p>
          </div>
        )}

        <textarea
          value={story}
          onChange={(event) => setStory(event.target.value)}
          maxLength={FIELD_LIMITS.story}
          rows={4}
          required
          autoFocus
          placeholder="share a thought, mirror moment, or shift..."
          className="w-full px-3.5 py-2.5 text-sm bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none resize-y leading-relaxed"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={alias}
            onChange={(event) => setAlias(event.target.value)}
            maxLength={FIELD_LIMITS.alias}
            placeholder="alias (e.g. m.)"
            required
            aria-label="display alias"
            className="px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
          />
          <input
            type="text"
            value={timeframe}
            onChange={(event) => setTimeframe(event.target.value)}
            maxLength={FIELD_LIMITS.timeframe}
            placeholder="timeframe (optional)"
            aria-label="timeframe (optional)"
            className="px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
          />
        </div>

        <input
          type="text"
          list="feed-modal-subliminal-titles"
          value={subTitle}
          onChange={(event) => setSubTitle(event.target.value)}
          maxLength={120}
          placeholder="subliminal used (optional)"
          aria-label="subliminal used (optional)"
          className="w-full px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
        />
        <datalist id="feed-modal-subliminal-titles">
          {subliminals.map((s) => (
            <option key={s.id} value={s.title} />
          ))}
        </datalist>

        <input
          type="text"
          value={hashtagsInput}
          onChange={(event) => setHashtagsInput(event.target.value)}
          maxLength={180}
          placeholder="hashtags (optional, e.g. #glowup #mindset) — or type #tags inside your post"
          aria-label="hashtags (optional)"
          className="w-full px-3 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
        />

        {photoError && <p className="text-xs text-[#D6A586]">{photoError}</p>}

        {postImageUrl && (
          <div className="relative film-photo-frame border border-[#6F4B3B]/55 rounded-xs max-w-xs">
            <img
              src={postImageUrl}
              alt="attached preview"
              referrerPolicy="no-referrer"
              className="w-full max-h-56 object-cover contrast-[0.96] saturate-[0.93]"
            />
            <button
              type="button"
              onClick={() => setPostImageUrl('')}
              aria-label="remove attached image"
              className="absolute top-2 right-2 z-10 p-1.5 bg-[#161210]/90 border border-[#6F4B3B]/70 text-[#E8DCE0] hover:bg-[#E8DCE0] hover:text-[#161210] rounded-xs cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <p className="text-[11px] text-[#B4A4C9] leading-relaxed">
          feed rules: keep posts kind and genuine — no links, spam, harassment, explicit photos,
          or medical claims. violations can result in post or account removal.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A2E2B]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={shareCat}
              onChange={(event) => setShareCat(event.target.value as FeedCategory)}
              aria-label="post category"
              className="px-3 py-1.5 text-xs bg-[#2A2E2B] text-[#E8DCE0] border border-[#6F4B3B]/55 focus:border-[#D6A586] rounded-xs outline-none"
            >
              {FEED_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={processingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs border border-[#6F4B3B]/55 bg-[#2A2E2B] text-[#C7B6D4] hover:text-[#E8DCE0] hover:border-[#D6A586] transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              {processingPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-[#D6A586]" />
              )}
              <span>image</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={sharing || processingPhoto || Boolean(moderationStatus)}
            className="px-5 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] transition-colors rounded-xs disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSignedIn
              ? sharing
                ? isEditing
                  ? 'saving...'
                  : 'posting...'
                : isEditing
                  ? 'save changes'
                  : 'post'
              : 'sign in to post'}
          </button>
        </div>
      </form>
    </div>
  );
}
