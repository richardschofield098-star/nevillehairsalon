import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Instagram, MessageCircle, Phone, Send, X } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { buildWhatsAppUrl, SALON_CONTACT } from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ChatMessage, ChatThread } from '../lib/types';
import { cleanMultiline, cleanText, generateDocId, LIMITS } from '../lib/validation';
import { useAuth } from './AuthContext';

interface LiveChatWidgetProps {
  open: boolean;
  onToggle: (next: boolean) => void;
}

export function LiveChatWidget({ open, onToggle }: LiveChatWidgetProps) {
  const { user, profile, authReady, isAdmin, signInWithGoogle } = useAuth();

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeChatId = isAdmin ? selectedChatId : user?.uid ?? null;

  // Admin: load active client threads when widget opens
  useEffect(() => {
    if (!open || !authReady || !user || !isAdmin) return;
    const loadThreads = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'chats'), limit(40)));
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<ChatThread, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setThreads(list);
        if (!selectedChatId && list.length > 0) {
          setSelectedChatId(list[0].id);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'chats');
        } catch (wrapped) {
          setChatError(formatUserFacingError(wrapped));
        }
      }
    };
    void loadThreads();
  }, [authReady, isAdmin, open, selectedChatId, user]);

  // Real-time messages listener when chat drawer is open
  useEffect(() => {
    if (!open || !authReady || !user || !activeChatId) {
      setMessages([]);
      return;
    }
    const path = `chats/${activeChatId}/messages`;
    const q = query(collection(db, path), limit(80));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<ChatMessage, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
        setMessages(list);
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          setChatError(formatUserFacingError(wrapped));
        }
      },
    );
    return unsubscribe;
  }, [activeChatId, authReady, open, user]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !activeChatId) return;
    const text = cleanMultiline(draft, LIMITS.chatTextMax);
    if (!text) return;

    setChatError(null);
    setSending(true);
    try {
      const threadRef = doc(db, 'chats', activeChatId);
      const threadSnap = await getDoc(threadRef);
      const msgRef = doc(db, `chats/${activeChatId}/messages`, generateDocId('msg'));
      const senderRole: 'client' | 'admin' = isAdmin ? 'admin' : 'client';
      const senderName = cleanText(profile?.displayName || user.displayName || 'Guest', LIMITS.nameMax);
      const lastMessage = text.slice(0, LIMITS.chatLastMessageMax);

      const batch = writeBatch(db);
      if (!threadSnap.exists()) {
        batch.set(threadRef, {
          clientId: activeChatId,
          clientName: senderName,
          lastMessage,
          lastSenderRole: senderRole,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(threadRef, {
          lastMessage,
          lastSenderRole: senderRole,
          status: 'open',
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        senderId: user.uid,
        senderName,
        senderRole,
        text,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setDraft('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `chats/${activeChatId}/messages`);
      } catch (wrapped) {
        setChatError(formatUserFacingError(wrapped));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Thato Hair Salon live chat"
          className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[370px] h-[500px] max-h-[75vh] bg-white border border-[#E4E0D8] shadow-xl flex flex-col"
        >
          {/* Drawer Header */}
          <div className="px-5 py-4 bg-[#18181B] text-white flex items-center justify-between">
            <div>
              <p className="font-display text-xl leading-none">Thato Live Chat</p>
              <p className="text-[11px] text-white/75 mt-1">Direct studio messaging</p>
            </div>
            <button
              type="button"
              onClick={() => onToggle(false)}
              aria-label="Close live chat"
              className="p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Admin thread selector */}
          {user && isAdmin && (
            <div className="px-4 py-2.5 bg-[#F9F8F6] border-b border-[#E4E0D8]">
              <select
                aria-label="Select client conversation"
                value={selectedChatId || ''}
                onChange={(e) => setSelectedChatId(e.target.value)}
                className="w-full text-xs bg-white border border-[#E4E0D8] px-2.5 py-1.5 text-[#18181B]"
              >
                {threads.length === 0 ? (
                  <option value="">No client conversations yet</option>
                ) : (
                  threads.map((thread) => (
                    <option key={thread.id} value={thread.id}>
                      {thread.clientName} — {thread.lastMessage.slice(0, 28)}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F9F8F6]">
            {!user ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <MessageCircle className="w-7 h-7 text-[#7C5A3B] mb-3" strokeWidth={1.5} />
                <p className="text-sm font-semibold text-[#18181B] mb-1">
                  Chat directly with our stylists
                </p>
                <p className="text-xs text-[#52525B] leading-relaxed mb-5">
                  Sign in with Google to keep your chat history synced, or reach us instantly on WhatsApp below.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-5 py-2 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
                >
                  Sign in to Chat
                </button>
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-8 px-4">
                <p className="text-xs text-[#52525B] leading-relaxed">
                  {isAdmin && !activeChatId
                    ? 'When a client sends a message, their conversation will appear in the inbox dropdown above.'
                    : 'Ask about availability, braid prep, color consultations, or rescheduling.'}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const mine = msg.senderId === user.uid;
                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <span className="text-[10px] text-[#71717A] mb-0.5 px-1">
                      {msg.senderName} {msg.senderRole === 'admin' ? '· Salon' : ''}
                    </span>
                    <div
                      className={`max-w-[85%] px-3.5 py-2 text-xs leading-relaxed ${
                        mine
                          ? 'bg-[#18181B] text-white'
                          : 'bg-white border border-[#E4E0D8] text-[#18181B]'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {chatError && (
            <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] px-4 py-2 border-t border-[#FECACA]">
              {chatError}
            </p>
          )}

          {/* Message Input */}
          {user && activeChatId && (
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-[#E4E0D8] bg-white flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={LIMITS.chatTextMax}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type your message..."
                aria-label="Chat message"
                className="flex-1 px-3 py-2 text-xs bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="p-2 bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Quick Social Handoff Footer */}
          <div className="px-4 py-2.5 bg-[#F1EFEA] border-t border-[#E4E0D8] flex items-center justify-between text-[11px] text-[#52525B]">
            <span>Or reach us via:</span>
            <div className="flex items-center gap-3">
              <a
                href={buildWhatsAppUrl('Hi Thato Hair Salon, I have a quick question.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#18181B]"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <a
                href={SALON_CONTACT.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#18181B]"
              >
                <Instagram className="w-3.5 h-3.5" /> DM
              </a>
              <a
                href={SALON_CONTACT.phoneHref}
                className="inline-flex items-center gap-1 hover:text-[#18181B]"
              >
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Compact Floating Live Chat Button (zero pulsing dots) */}
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-label={open ? 'Close live chat' : 'Open live chat'}
        className="fixed bottom-4 right-4 sm:right-6 z-50 h-11 px-4 inline-flex items-center gap-2 bg-[#18181B] text-white text-xs font-semibold shadow-lg hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
        <span>{open ? 'Close Chat' : 'Live Chat'}</span>
      </button>
    </>
  );
}
