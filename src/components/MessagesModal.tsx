import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { ArrowLeft, Flag, MessageCircle, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  getConversationId,
  isCreatorProfile,
  isValidJournalPhotoUrl,
  isVerifiedProfile,
  type Conversation,
  type DirectMessage,
  type ModeratedUser,
  type PublicProfile,
} from '../types';
import type { ReportTarget } from './ReportModal';
import { VerifiedBadge } from './VerifiedBadge';

interface MessagesModalProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  currentUid: string | null;
  initialPeerUid: string | null;
  conversations: Conversation[];
  profilesByUid: Record<string, PublicProfile>;
  moderationStatus?: ModeratedUser | null;
  onRequireSignIn: () => void;
  onOpenUserProfile: (targetUid: string) => void;
  onSendDirectMessage: (recipientUid: string, body: string) => Promise<boolean>;
  onReportMessage?: (target: ReportTarget) => void;
}

function formatMessageTime(ts: DirectMessage['createdAt']): string {
  if (!ts || typeof ts.toMillis !== 'function') return 'just now';
  const diffMs = Math.max(0, Date.now() - ts.toMillis());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(ts.toMillis())
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    .toLowerCase();
}

export function MessagesModal({
  open,
  onClose,
  isSignedIn,
  currentUid,
  initialPeerUid,
  conversations,
  profilesByUid,
  moderationStatus = null,
  onRequireSignIn,
  onOpenUserProfile,
  onSendDirectMessage,
  onReportMessage,
}: MessagesModalProps) {
  const [selectedPeerUid, setSelectedPeerUid] = useState<string | null>(initialPeerUid);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!currentUid || selectedPeerUid === currentUid) {
      setSelectedPeerUid(null);
      return;
    }
    if (!open) return;
    if (initialPeerUid && initialPeerUid !== currentUid) {
      setSelectedPeerUid(initialPeerUid);
      return;
    }
    if (!selectedPeerUid && conversations.length > 0) {
      const firstOther = conversations[0].participantIds.find((id) => id !== currentUid) || null;
      setSelectedPeerUid(firstOther);
    }
  }, [open, initialPeerUid, currentUid, conversations, selectedPeerUid]);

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

  const activeConversationId = useMemo(() => {
    if (!currentUid || !selectedPeerUid || currentUid === selectedPeerUid) return null;
    return getConversationId(currentUid, selectedPeerUid);
  }, [currentUid, selectedPeerUid]);

  const activeConversationExists = useMemo(
    () => Boolean(activeConversationId && conversations.some((c) => c.id === activeConversationId)),
    [activeConversationId, conversations],
  );

  useEffect(() => {
    if (!open || !isSignedIn || !activeConversationId || !activeConversationExists) {
      setMessages([]);
      return;
    }
    const path = `conversations/${activeConversationId}/messages`;
    const q = query(collection(db, path), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: DirectMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DirectMessage, 'id'>),
        }));
        items.sort((a, b) => {
          const aTime =
            a.createdAt && typeof a.createdAt.toMillis === 'function'
              ? a.createdAt.toMillis()
              : Number.MAX_SAFE_INTEGER;
          const bTime =
            b.createdAt && typeof b.createdAt.toMillis === 'function'
              ? b.createdAt.toMillis()
              : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        });
        setMessages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
    return unsubscribe;
  }, [open, isSignedIn, activeConversationId, activeConversationExists]);

  useEffect(() => {
    if (!open) return;
    listBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages.length]);

  const peerList = useMemo(() => {
    if (!currentUid) return [];
    const seen = new Set<string>();
    const list: { peerUid: string; lastText: string; updatedAt: Conversation['updatedAt'] }[] = [];

    conversations.forEach((conv) => {
      const peerUid = conv.participantIds.find((id) => id !== currentUid);
      if (peerUid && !seen.has(peerUid)) {
        seen.add(peerUid);
        list.push({
          peerUid,
          lastText: conv.lastMessageText,
          updatedAt: conv.updatedAt,
        });
      }
    });

    if (selectedPeerUid && selectedPeerUid !== currentUid && !seen.has(selectedPeerUid)) {
      list.unshift({
        peerUid: selectedPeerUid,
        lastText: 'new conversation',
        updatedAt: null,
      });
    }
    return list;
  }, [conversations, currentUid, selectedPeerUid]);

  if (!open) return null;

  const activePeerProfile = selectedPeerUid ? profilesByUid[selectedPeerUid] || null : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (moderationStatus) {
      return;
    }
    const text = draft.trim();
    if (!selectedPeerUid || !text || sending) return;
    setSending(true);
    try {
      const sent = await onSendDirectMessage(
        selectedPeerUid,
        text.slice(0, FIELD_LIMITS.directMessageBody),
      );
      if (sent) {
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161210]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="direct messages"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="bg-[#1D1C1A] border border-[#6F4B3B]/65 rounded-sm max-w-3xl w-full h-[560px] max-h-[85vh] flex flex-col overflow-hidden shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#6F4B3B]/45">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="w-4 h-4 text-[#D6A586]" />
            <h2 className="font-serif text-xl text-[#E8DCE0]">messages</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close messages"
            className="p-1.5 text-[#C7B6D4] hover:text-[#D6A586] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isSignedIn || !currentUid ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <p className="font-serif italic text-2xl text-[#E8DCE0]">
              sign in to send direct messages
            </p>
            <p className="text-xs text-[#C7B6D4] max-w-sm leading-relaxed">
              connect privately with other listeners and share notes inside your sweetener sanctuary.
            </p>
            <button
              type="button"
              onClick={onRequireSignIn}
              className="px-5 py-2.5 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] rounded-xs cursor-pointer"
            >
              sign in with google
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
            {/* Conversations sidebar */}
            <aside
              className={`md:col-span-4 border-b md:border-b-0 md:border-r border-[#6F4B3B]/45 overflow-y-auto ${
                selectedPeerUid ? 'hidden md:block' : 'block'
              }`}
            >
              {peerList.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="font-serif italic text-lg text-[#E8DCE0]">no messages yet</p>
                  <p className="text-xs text-[#B4A4C9] leading-relaxed">
                    open any profile in the feed and tap message to start a private conversation.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#2A2E2B]">
                  {peerList.map((item) => {
                    const prof = profilesByUid[item.peerUid];
                    const name = prof?.displayName || 'sweetener listener';
                    const handle = prof?.handle || '';
                    const avatar =
                      prof?.avatarUrl && isValidJournalPhotoUrl(prof.avatarUrl) ? prof.avatarUrl : '';
                    const isActive = selectedPeerUid === item.peerUid;
                    return (
                      <button
                        key={item.peerUid}
                        type="button"
                        onClick={() => setSelectedPeerUid(item.peerUid)}
                        className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#2A2E2B] text-[#E8DCE0]'
                            : 'hover:bg-[#2A2E2B]/55 text-[#E8DCE0]'
                        }`}
                      >
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#161210] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-sm text-[#D6A586] shrink-0">
                            {name.slice(0, 1).toLowerCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-[#E8DCE0] inline-flex items-center gap-1 min-w-0">
                              <span className="truncate">{handle ? `@${handle}` : name}</span>
                              {isVerifiedProfile(prof) && (
                                <VerifiedBadge
                                  kind={isCreatorProfile(prof) ? 'creator' : 'verified'}
                                  size="xs"
                                />
                              )}
                            </p>
                            {item.updatedAt && (
                              <span className="text-[10px] text-[#B4A4C9] shrink-0">
                                {formatMessageTime(item.updatedAt)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#C7B6D4] truncate mt-0.5">
                            {item.lastText}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Active thread pane */}
            <section
              className={`md:col-span-8 flex flex-col min-h-0 bg-[#161210] ${
                selectedPeerUid ? 'flex' : 'hidden md:flex'
              }`}
            >
              {!selectedPeerUid ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
                  <p className="font-serif italic text-2xl text-[#E8DCE0]">select a conversation</p>
                  <p className="text-xs text-[#B4A4C9]">
                    your direct messages stay private between you and the person you message.
                  </p>
                </div>
              ) : (
                <>
                  {/* Thread header */}
                  <div className="px-4 py-3 bg-[#1D1C1A] border-b border-[#6F4B3B]/45 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedPeerUid(null)}
                        aria-label="back to conversations"
                        className="md:hidden p-1 text-[#C7B6D4] hover:text-[#D6A586] cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenUserProfile(selectedPeerUid);
                        }}
                        className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
                      >
                        {activePeerProfile?.avatarUrl &&
                        isValidJournalPhotoUrl(activePeerProfile.avatarUrl) ? (
                          <img
                            src={activePeerProfile.avatarUrl}
                            alt={activePeerProfile.displayName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93] shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#2A2E2B] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-xs text-[#D6A586] shrink-0">
                            {(activePeerProfile?.displayName || 's').slice(0, 1).toLowerCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#E8DCE0] group-hover:text-[#D6A586] group-hover:underline underline-offset-4 inline-flex items-center gap-1 max-w-full">
                            <span className="truncate">
                              {activePeerProfile?.handle
                                ? `@${activePeerProfile.handle}`
                                : activePeerProfile?.displayName || 'sweetener listener'}
                            </span>
                            {isVerifiedProfile(activePeerProfile) && (
                              <VerifiedBadge
                                kind={isCreatorProfile(activePeerProfile) ? 'creator' : 'verified'}
                                size="xs"
                              />
                            )}
                          </p>
                          <p className="text-[11px] text-[#B4A4C9] truncate">
                            {activePeerProfile?.displayName || 'view profile'}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Messages list */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center space-y-1.5 py-10">
                        <p className="font-serif italic text-xl text-[#E8DCE0]">
                          say hello
                          {activePeerProfile?.handle ? ` to @${activePeerProfile.handle}` : ''}
                        </p>
                        <p className="text-xs text-[#B4A4C9]">
                          messages are private between the two of you.
                        </p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isMine = msg.senderId === currentUid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`group relative max-w-[82%] px-3.5 py-2 rounded-sm text-xs leading-relaxed whitespace-pre-wrap ${
                                isMine
                                  ? 'bg-[#6F4B3B] text-[#E8DCE0]'
                                  : 'bg-[#1D1C1A] border border-[#6F4B3B]/45 text-[#E8DCE0]'
                              }`}
                            >
                              {msg.body}
                              {!isMine && activeConversationId && onReportMessage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReportMessage({
                                      targetType: 'direct_message',
                                      targetId: msg.id,
                                      parentId: activeConversationId,
                                      targetAuthorId: msg.senderId,
                                      targetAuthorLabel: activePeerProfile?.handle
                                        ? `@${activePeerProfile.handle}`
                                        : activePeerProfile?.displayName || 'listener',
                                      contentSnapshot: msg.body,
                                    })
                                  }
                                  aria-label="report message"
                                  title="report message"
                                  className="ml-2 inline-flex align-middle opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus:opacity-100 text-[#B4A4C9] hover:text-[#D6A586] transition-opacity cursor-pointer"
                                >
                                  <Flag className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <span className="text-[10px] text-[#B4A4C9]/75 mt-1 px-0.5">
                              {formatMessageTime(msg.createdAt)}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={listBottomRef} />
                  </div>

                  {/* Message input or moderation notice */}
                  {moderationStatus ? (
                    <div className="p-3.5 bg-[#1D1C1A] border-t border-[#6F4B3B]/45 text-xs space-y-0.5">
                      <p className="font-medium text-[#D6A586]">
                        messaging restricted ({moderationStatus.status})
                      </p>
                      <p className="text-[#C7B6D4]">{moderationStatus.reason}</p>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmit}
                      className="p-3.5 bg-[#1D1C1A] border-t border-[#6F4B3B]/45 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        maxLength={FIELD_LIMITS.directMessageBody}
                        placeholder={
                          activePeerProfile?.handle
                            ? `message @${activePeerProfile.handle}...`
                            : 'write a message...'
                        }
                        className="flex-1 px-3.5 py-2 text-xs bg-[#161210] text-[#E8DCE0] placeholder:text-[#B4A4C9]/55 border border-[#6F4B3B]/45 focus:border-[#D6A586] rounded-xs outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        aria-label="send message"
                        className="px-4 py-2 text-xs font-medium bg-[#E8DCE0] text-[#161210] hover:bg-[#D6A586] disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 rounded-xs cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>{sending ? 'sending...' : 'send'}</span>
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
