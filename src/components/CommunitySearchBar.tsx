import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, FileText, Hash, Search, User as UserIcon, X } from 'lucide-react';
import {
  FEED_CATEGORIES,
  formatHandle,
  getPostHashtags,
  isCreatorProfile,
  isValidJournalPhotoUrl,
  isVerifiedProfile,
  normalizeHashtag,
  type CommunityResult,
  type PublicProfile,
  type Subliminal,
} from '../types';
import { VerifiedBadge } from './VerifiedBadge';

interface CommunitySearchBarProps {
  profilesByUid: Record<string, PublicProfile>;
  communityResults: CommunityResult[];
  subliminals: Subliminal[];
  activeTopicQuery?: string | null;
  onSelectUser: (uid: string) => void;
  onSelectHashtag: (tag: string) => void;
  onSelectTopic: (topicQuery: string) => void;
}

type SearchFilterTab = 'all' | 'accounts' | 'topics';

type RecentSearchItem =
  | { kind: 'user'; uid: string; handle: string; displayName: string; avatarUrl: string }
  | { kind: 'hashtag'; tag: string }
  | { kind: 'topic'; query: string };

interface SearchableUser {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  followersCount: number;
  isCreator: boolean;
  postCount: number;
}

interface SearchableTopic {
  title: string;
  category: string;
  postCount: number;
}

const RECENT_STORAGE_KEY = 'sweetener_recent_searches_v1';

function loadRecentSearches(): RecentSearchItem[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 8) as RecentSearchItem[];
  } catch {
    return [];
  }
}

function saveRecentSearches(items: RecentSearchItem[]) {
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore storage quota errors
  }
}

function isSameRecent(a: RecentSearchItem, b: RecentSearchItem): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'user' && b.kind === 'user') return a.uid === b.uid;
  if (a.kind === 'hashtag' && b.kind === 'hashtag') return a.tag === b.tag;
  if (a.kind === 'topic' && b.kind === 'topic') {
    return a.query.toLowerCase() === b.query.toLowerCase();
  }
  return false;
}

export function CommunitySearchBar({
  profilesByUid,
  communityResults,
  subliminals,
  activeTopicQuery = null,
  onSelectUser,
  onSelectHashtag,
  onSelectTopic,
}: CommunitySearchBarProps) {
  const [queryText, setQueryText] = useState(activeTopicQuery || '');
  const [open, setOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<SearchFilterTab>('all');
  const [recentItems, setRecentItems] = useState<RecentSearchItem[]>(() => loadRecentSearches());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQueryText(activeTopicQuery || '');
  }, [activeTopicQuery]);

  useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleMouseDown);
    }
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open]);

  function pushRecent(entry: RecentSearchItem) {
    setRecentItems((prev) => {
      const next = [entry, ...prev.filter((item) => !isSameRecent(item, entry))].slice(0, 8);
      saveRecentSearches(next);
      return next;
    });
  }

  function removeRecent(entry: RecentSearchItem) {
    setRecentItems((prev) => {
      const next = prev.filter((item) => !isSameRecent(item, entry));
      saveRecentSearches(next);
      return next;
    });
  }

  function clearAllRecent() {
    setRecentItems([]);
    saveRecentSearches([]);
  }

  const activeResults = useMemo(
    () =>
      communityResults.filter(
        (post) => !(post.ownerId && profilesByUid[post.ownerId]?.deactivated),
      ),
    [communityResults, profilesByUid],
  );

  const searchableUsers = useMemo<SearchableUser[]>(() => {
    const postCountByUid = new Map<string, number>();
    activeResults.forEach((post) => {
      if (post.ownerId) {
        postCountByUid.set(post.ownerId, (postCountByUid.get(post.ownerId) || 0) + 1);
      }
    });

    const userMap = new Map<string, SearchableUser>();
    Object.values(profilesByUid).forEach((profile) => {
      if (!profile.ownerId || profile.deactivated) return;
      userMap.set(profile.ownerId, {
        uid: profile.ownerId,
        handle: (profile.handle || formatHandle(profile.displayName || 'listener', profile.ownerId)).toLowerCase(),
        displayName: profile.displayName || 'sweetener listener',
        bio: profile.bio || '',
        avatarUrl:
          profile.avatarUrl && isValidJournalPhotoUrl(profile.avatarUrl) ? profile.avatarUrl : '',
        followersCount: typeof profile.followersCount === 'number' ? profile.followersCount : 0,
        isCreator: isCreatorProfile(profile),
        postCount: postCountByUid.get(profile.ownerId) || 0,
      });
    });

    activeResults.forEach((post) => {
      if (!post.ownerId || userMap.has(post.ownerId) || profilesByUid[post.ownerId]?.deactivated) {
        return;
      }
      const displayName = post.alias || 'sweetener listener';
      userMap.set(post.ownerId, {
        uid: post.ownerId,
        handle: (post.authorHandle || formatHandle(displayName, post.ownerId)).toLowerCase(),
        displayName,
        bio: '',
        avatarUrl:
          post.authorAvatarUrl && isValidJournalPhotoUrl(post.authorAvatarUrl)
            ? post.authorAvatarUrl
            : '',
        followersCount: 0,
        isCreator: isCreatorProfile({ handle: post.authorHandle || '' }),
        postCount: postCountByUid.get(post.ownerId) || 1,
      });
    });

    return Array.from(userMap.values()).sort(
      (a, b) =>
        b.followersCount - a.followersCount ||
        b.postCount - a.postCount ||
        a.handle.localeCompare(b.handle),
    );
  }, [profilesByUid, activeResults]);

  const searchableHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    activeResults.forEach((post) => {
      getPostHashtags(post).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [activeResults]);

  const searchableTopics = useMemo<SearchableTopic[]>(() => {
    const map = new Map<string, SearchableTopic>();
    activeResults.forEach((post) => {
      const title = (post.subliminalTitle || '').trim();
      if (!title || title.toLowerCase() === 'general note') return;
      const key = title.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.postCount += 1;
      } else {
        map.set(key, {
          title,
          category: post.category,
          postCount: 1,
        });
      }
    });
    subliminals.forEach((sub) => {
      const key = sub.title.trim().toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, {
          title: sub.title,
          category: sub.category,
          postCount: 0,
        });
      }
    });
    FEED_CATEGORIES.forEach((cat) => {
      const count = activeResults.filter((p) => p.category === cat).length;
      if (count > 0 && !map.has(cat)) {
        map.set(cat, {
          title: cat,
          category: 'category',
          postCount: count,
        });
      }
    });
    return Array.from(map.values()).sort(
      (a, b) => b.postCount - a.postCount || a.title.localeCompare(b.title),
    );
  }, [activeResults, subliminals]);

  const rawTrimmed = queryText.trim();
  const normalizedQuery = rawTrimmed.toLowerCase();
  const isAtQuery = normalizedQuery.startsWith('@');
  const isHashQuery = normalizedQuery.startsWith('#');
  const cleanUserQuery = isAtQuery ? normalizedQuery.slice(1) : normalizedQuery;
  const cleanTagQuery = isHashQuery ? normalizeHashtag(normalizedQuery) : normalizedQuery;

  const matchedUsers = useMemo(() => {
    if (!normalizedQuery) return [];
    const cap = filterTab === 'accounts' ? 8 : 5;
    return searchableUsers
      .map((u) => {
        if (!cleanUserQuery) return { u, score: 10 };
        const h = u.handle.toLowerCase();
        const d = u.displayName.toLowerCase();
        const b = u.bio.toLowerCase();
        let score = 0;
        if (h === cleanUserQuery) score = 100;
        else if (h.startsWith(cleanUserQuery)) score = 85;
        else if (d.startsWith(cleanUserQuery)) score = 70;
        else if (h.includes(cleanUserQuery)) score = 55;
        else if (d.includes(cleanUserQuery)) score = 45;
        else if (b.includes(cleanUserQuery)) score = 25;
        return { u, score };
      })
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.u.followersCount - a.u.followersCount ||
          b.u.postCount - a.u.postCount,
      )
      .slice(0, cap)
      .map((entry) => entry.u);
  }, [searchableUsers, normalizedQuery, cleanUserQuery, filterTab]);

  const matchedHashtags = useMemo(() => {
    if (!normalizedQuery || isAtQuery) return [];
    const needle = cleanTagQuery || normalizedQuery.replace(/^#+/, '');
    const cap = filterTab === 'topics' ? 8 : 4;
    return searchableHashtags
      .filter((item) => !needle || item.tag.includes(needle))
      .slice(0, cap);
  }, [searchableHashtags, normalizedQuery, isAtQuery, cleanTagQuery, filterTab]);

  const matchedTopics = useMemo(() => {
    if (!normalizedQuery || isAtQuery) return [];
    const needle = cleanTagQuery || normalizedQuery;
    const cap = filterTab === 'topics' ? 6 : 4;
    return searchableTopics
      .filter(
        (item) =>
          item.title.toLowerCase().includes(needle) || item.category.toLowerCase().includes(needle),
      )
      .slice(0, cap);
  }, [searchableTopics, normalizedQuery, isAtQuery, cleanTagQuery, filterTab]);

  const matchedPosts = useMemo(() => {
    if (!normalizedQuery || isAtQuery) return [];
    const needle = cleanTagQuery || normalizedQuery;
    const cap = filterTab === 'topics' ? 8 : 4;
    return activeResults
      .map((post) => {
        const title = (post.subliminalTitle || '').toLowerCase();
        const cat = (post.category || '').toLowerCase();
        const story = (post.story || '').toLowerCase();
        const tags = getPostHashtags(post);
        const author = `${post.alias} ${post.authorHandle || ''}`.toLowerCase();
        let score = 0;
        if (tags.some((t) => t === needle)) score += 90;
        else if (tags.some((t) => t.includes(needle))) score += 65;
        if (title.includes(needle)) score += 75;
        if (cat.includes(needle)) score += 45;
        if (story.includes(needle)) score += 40;
        if (author.includes(needle)) score += 20;
        return { post, score };
      })
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          (b.post.createdAt?.toMillis() || 0) - (a.post.createdAt?.toMillis() || 0),
      )
      .slice(0, cap)
      .map((entry) => entry.post);
  }, [activeResults, normalizedQuery, isAtQuery, cleanTagQuery, filterTab]);

  function handlePickUser(user: {
    uid: string;
    handle: string;
    displayName: string;
    avatarUrl: string;
  }) {
    pushRecent({
      kind: 'user',
      uid: user.uid,
      handle: user.handle,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    });
    setOpen(false);
    onSelectUser(user.uid);
  }

  function handlePickHashtag(tag: string) {
    const clean = normalizeHashtag(tag);
    if (!clean) return;
    pushRecent({ kind: 'hashtag', tag: clean });
    setQueryText(`#${clean}`);
    setOpen(false);
    onSelectHashtag(clean);
  }

  function handlePickTopic(topic: string) {
    const clean = topic.trim();
    if (!clean) return;
    pushRecent({ kind: 'topic', query: clean });
    setQueryText(clean);
    setOpen(false);
    onSelectTopic(clean);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!rawTrimmed) return;
    if (isAtQuery && matchedUsers.length > 0) {
      handlePickUser(matchedUsers[0]);
      return;
    }
    if (isHashQuery) {
      const cleanTag = normalizeHashtag(rawTrimmed);
      if (cleanTag) {
        handlePickHashtag(cleanTag);
        return;
      }
    }
    handlePickTopic(rawTrimmed);
  }

  const showAccounts = filterTab === 'all' || filterTab === 'accounts';
  const showTopics = filterTab === 'all' || filterTab === 'topics';
  const hasAnyMatches =
    (showAccounts && matchedUsers.length > 0) ||
    (showTopics &&
      (matchedHashtags.length > 0 || matchedTopics.length > 0 || matchedPosts.length > 0));

  return (
    <div ref={containerRef} className="relative w-full max-w-lg mx-auto text-left">
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex items-center gap-2.5 px-3.5 py-2.5 bg-[#1D1C1A] border border-[#6F4B3B]/60 focus-within:border-[#D6A586] rounded-sm transition-colors shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
      >
        <Search className="w-4 h-4 text-[#B4A4C9] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={queryText}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQueryText(event.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="search users, @handles, #tags, or post topics..."
          aria-label="search users or post topics"
          aria-expanded={open}
          role="combobox"
          aria-autocomplete="list"
          className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#E8DCE0] placeholder:text-[#B4A4C9]/60 outline-none"
        />
        {queryText && (
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              if (activeTopicQuery) {
                onSelectTopic('');
              }
              inputRef.current?.focus();
            }}
            aria-label="clear search"
            className="p-1 text-[#B4A4C9] hover:text-[#D6A586] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-2 z-40 bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm shadow-[0_24px_60px_rgba(0,0,0,0.72)] overflow-hidden"
          role="listbox"
          aria-label="search suggestions"
        >
          {/* Segmented filter tabs like Instagram's search filter tabs */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#2A2E2B] bg-[#161210]/70">
            <div className="flex items-center gap-1">
              {([
                { id: 'all', label: 'top' },
                { id: 'accounts', label: 'accounts' },
                { id: 'topics', label: 'topics' },
              ] as { id: SearchFilterTab; label: string }[]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterTab(t.id)}
                  className={`px-3 py-1 text-xs rounded-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterTab === t.id
                      ? 'bg-[#E8DCE0] text-[#161210] font-medium'
                      : 'text-[#C7B6D4] hover:text-[#D6A586]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {rawTrimmed && (
              <button
                type="button"
                onClick={() => handlePickTopic(rawTrimmed)}
                className="text-[11px] text-[#D6A586] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                search feed
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#2A2E2B]">
            {!normalizedQuery ? (
              <>
                {recentItems.length > 0 && (
                  <section className="py-2">
                    <div className="px-4 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#B4A4C9]">recent</span>
                      <button
                        type="button"
                        onClick={clearAllRecent}
                        className="text-[11px] text-[#D6A586] hover:underline underline-offset-4 cursor-pointer"
                      >
                        clear all
                      </button>
                    </div>
                    {recentItems.map((entry, idx) => {
                      if (entry.kind === 'user') {
                        return (
                          <div
                            key={`rec-u-${entry.uid}-${idx}`}
                            className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-[#2A2E2B]/55 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => handlePickUser(entry)}
                              className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                            >
                              {entry.avatarUrl && isValidJournalPhotoUrl(entry.avatarUrl) ? (
                                <img
                                  src={entry.avatarUrl}
                                  alt={entry.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-[#6F4B3B]/60 shrink-0"
                                />
                              ) : (
                                <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#D6A586] font-serif italic text-sm flex items-center justify-center shrink-0">
                                  {(entry.displayName || 's').slice(0, 1).toLowerCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#E8DCE0] truncate">
                                  @{entry.handle}
                                </p>
                                <p className="text-[11px] text-[#B4A4C9] truncate">
                                  {entry.displayName}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRecent(entry)}
                              aria-label={`remove @${entry.handle} from recent`}
                              className="p-1.5 text-[#B4A4C9]/70 hover:text-[#D6A586] cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      }
                      if (entry.kind === 'hashtag') {
                        return (
                          <div
                            key={`rec-h-${entry.tag}-${idx}`}
                            className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-[#2A2E2B]/55 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => handlePickHashtag(entry.tag)}
                              className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#C7B6D4] flex items-center justify-center shrink-0">
                                <Hash className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#E8DCE0] truncate">
                                  #{entry.tag}
                                </p>
                                <p className="text-[11px] text-[#B4A4C9]">hashtag topic</p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRecent(entry)}
                              aria-label={`remove #${entry.tag} from recent`}
                              className="p-1.5 text-[#B4A4C9]/70 hover:text-[#D6A586] cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={`rec-t-${entry.query}-${idx}`}
                          className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-[#2A2E2B]/55 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => handlePickTopic(entry.query)}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#B4A4C9] flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#E8DCE0] truncate">
                                {entry.query}
                              </p>
                              <p className="text-[11px] text-[#B4A4C9]">post topic search</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRecent(entry)}
                            aria-label={`remove ${entry.query} from recent`}
                            className="p-1.5 text-[#B4A4C9]/70 hover:text-[#D6A586] cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </section>
                )}

                {showAccounts && searchableUsers.length > 0 && (
                  <section className="py-2">
                    <p className="px-4 py-1.5 text-[11px] font-medium text-[#B4A4C9]">
                      suggested accounts
                    </p>
                    {searchableUsers.slice(0, 4).map((u) => (
                      <button
                        key={`sug-u-${u.uid}`}
                        type="button"
                        onClick={() => handlePickUser(u)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-[#6F4B3B]/60 shrink-0"
                          />
                        ) : (
                          <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#D6A586] font-serif italic text-sm flex items-center justify-center shrink-0">
                            {(u.displayName || 's').slice(0, 1).toLowerCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">@{u.handle}</p>
                          <p className="text-[11px] text-[#B4A4C9] truncate">
                            {u.displayName}
                            {u.postCount > 0 && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  {u.postCount} {u.postCount === 1 ? 'post' : 'posts'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    ))}
                  </section>
                )}

                {showTopics && (searchableHashtags.length > 0 || searchableTopics.length > 0) && (
                  <section className="py-2">
                    <p className="px-4 py-1.5 text-[11px] font-medium text-[#B4A4C9]">
                      trending post topics
                    </p>
                    {searchableHashtags.slice(0, 4).map((item) => (
                      <button
                        key={`sug-h-${item.tag}`}
                        type="button"
                        onClick={() => handlePickHashtag(item.tag)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#D6A586] flex items-center justify-center shrink-0">
                          <Hash className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">#{item.tag}</p>
                          <p className="text-[11px] text-[#B4A4C9] tabular-nums">
                            {item.count} {item.count === 1 ? 'post' : 'posts'}
                          </p>
                        </div>
                      </button>
                    ))}
                    {searchableTopics.slice(0, 3).map((topic) => (
                      <button
                        key={`sug-t-${topic.title}`}
                        type="button"
                        onClick={() => handlePickTopic(topic.title)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#C7B6D4] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">
                            {topic.title}
                          </p>
                          <p className="text-[11px] text-[#B4A4C9] truncate">
                            {topic.category}
                            {topic.postCount > 0 && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  {topic.postCount} {topic.postCount === 1 ? 'post' : 'posts'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    ))}
                  </section>
                )}
              </>
            ) : !hasAnyMatches ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-full border border-[#6F4B3B]/55 bg-[#161210] text-[#B4A4C9] flex items-center justify-center mx-auto">
                  {filterTab === 'accounts' ? (
                    <UserIcon className="w-4 h-4" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </div>
                <p className="text-xs text-[#C7B6D4]">
                  no direct matches found for &ldquo;{rawTrimmed}&rdquo;.
                </p>
                {!isAtQuery && (
                  <button
                    type="button"
                    onClick={() => handlePickTopic(rawTrimmed)}
                    className="px-4 py-1.5 text-xs bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
                  >
                    search feed posts for &ldquo;{rawTrimmed}&rdquo;
                  </button>
                )}
              </div>
            ) : (
              <>
                {showAccounts && matchedUsers.length > 0 && (
                  <section className="py-2">
                    <p className="px-4 py-1.5 text-[11px] font-medium text-[#B4A4C9]">accounts</p>
                    {matchedUsers.map((u) => (
                      <button
                        key={`match-u-${u.uid}`}
                        type="button"
                        onClick={() => handlePickUser(u)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-[#6F4B3B]/60 shrink-0"
                          />
                        ) : (
                          <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#D6A586] font-serif italic text-sm flex items-center justify-center shrink-0">
                            {(u.displayName || 's').slice(0, 1).toLowerCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] inline-flex items-center gap-1.5 max-w-full">
                            <span className="truncate">@{u.handle}</span>
                            {isVerifiedProfile(u) && (
                              <VerifiedBadge
                                kind={u.isCreator ? 'creator' : 'verified'}
                                size="xs"
                              />
                            )}
                          </p>
                          <p className="text-[11px] text-[#B4A4C9] truncate">
                            {u.displayName}
                            {u.followersCount > 0 && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  {u.followersCount}{' '}
                                  {u.followersCount === 1 ? 'follower' : 'followers'}
                                </span>
                              </>
                            )}
                            {u.postCount > 0 && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  {u.postCount} {u.postCount === 1 ? 'post' : 'posts'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    ))}
                  </section>
                )}

                {showTopics && (matchedHashtags.length > 0 || matchedTopics.length > 0) && (
                  <section className="py-2">
                    <p className="px-4 py-1.5 text-[11px] font-medium text-[#B4A4C9]">
                      topics &amp; hashtags
                    </p>
                    {matchedHashtags.map((item) => (
                      <button
                        key={`match-h-${item.tag}`}
                        type="button"
                        onClick={() => handlePickHashtag(item.tag)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#D6A586] flex items-center justify-center shrink-0">
                          <Hash className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">#{item.tag}</p>
                          <p className="text-[11px] text-[#B4A4C9] tabular-nums">
                            {item.count} {item.count === 1 ? 'post' : 'posts'}
                          </p>
                        </div>
                      </button>
                    ))}
                    {matchedTopics.map((topic) => (
                      <button
                        key={`match-t-${topic.title}`}
                        type="button"
                        onClick={() => handlePickTopic(topic.title)}
                        className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                      >
                        <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#C7B6D4] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#E8DCE0] truncate">
                            {topic.title}
                          </p>
                          <p className="text-[11px] text-[#B4A4C9] truncate">
                            {topic.category}
                            {topic.postCount > 0 && (
                              <>
                                {' · '}
                                <span className="tabular-nums">
                                  {topic.postCount} {topic.postCount === 1 ? 'post' : 'posts'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </button>
                    ))}
                  </section>
                )}

                {showTopics && matchedPosts.length > 0 && (
                  <section className="py-2">
                    <div className="px-4 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#B4A4C9]">
                        matching feed posts
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePickTopic(cleanTagQuery || rawTrimmed)}
                        className="text-[11px] text-[#D6A586] hover:underline underline-offset-4 cursor-pointer"
                      >
                        see all in feed
                      </button>
                    </div>
                    {matchedPosts.map((post) => {
                      const topicLabel =
                        post.subliminalTitle && post.subliminalTitle !== 'general note'
                          ? post.subliminalTitle
                          : post.category;
                      const authorLabel = post.authorHandle ? `@${post.authorHandle}` : post.alias;
                      return (
                        <button
                          key={`match-p-${post.id}`}
                          type="button"
                          onClick={() =>
                            handlePickTopic(
                              post.subliminalTitle && post.subliminalTitle !== 'general note'
                                ? post.subliminalTitle
                                : cleanTagQuery || rawTrimmed,
                            )
                          }
                          className="w-full px-4 py-2 flex items-start gap-3 hover:bg-[#2A2E2B]/55 text-left transition-colors cursor-pointer"
                        >
                          <span className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 text-[#B4A4C9] flex items-center justify-center shrink-0 mt-0.5">
                            <Search className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#E8DCE0] truncate">
                              {topicLabel}
                              <span className="text-[#B4A4C9] font-normal"> · {authorLabel}</span>
                            </p>
                            <p className="text-[11px] text-[#C7B6D4] line-clamp-1 mt-0.5">
                              {post.story}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
