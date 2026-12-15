"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { io, Socket } from "socket.io-client";
import EmojiPicker, { EmojiClickData } from "emoji-picker-react";
import {
  Search,
  Settings,
  Send,
  Smile,
  Reply,
  Trash2,
  Check,
  CheckCheck,
  ArrowLeft,
  MessageSquare,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { ProtectedRoute } from "@/components/route-guards";
import { registerActiveSocket } from "@/lib/socket";
import { useChatStore, ChatMessage, ChatUser } from "@/store/chat-store";

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <ChatApp />
    </ProtectedRoute>
  );
}

function ChatApp() {
  const { user } = useAuth();
  const currentUserId = user?.id;

  const {
    conversations,
    activeConversationId,
    messages,
    typingUsers,
    isConnected,
    replyingTo,
    setConnected,
    setConversations,
    setActiveConversationId,
    setMessages,
    addMessage,
    markMessageDeleted,
    updateMessageStatus,
    setTyping,
    setUserOnlineStatus,
    clearUnread,
    setReplyingTo,
  } = useChatStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ChatUser[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId);
  const activeMessages = activeConversationId
    ? messages[activeConversationId] || []
    : [];
  const isActiveUserTyping = activeConversationId
    ? Boolean(typingUsers[activeConversationId])
    : false;

  // Load initial conversations
  useEffect(() => {
    async function loadConvs() {
      try {
        const res = await fetch("/api/conversations", {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setConversations(data.conversations || []);
        }
      } finally {
        setLoadingConvs(false);
      }
    }
    loadConvs();
  }, [setConversations]);

  // Connect Socket.IO
  useEffect(() => {
    if (!currentUserId) return;

    const socket = io({
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;
    registerActiveSocket(socket);

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("user:online", ({ userId }: { userId: string }) => {
      setUserOnlineStatus(userId, true);
    });

    socket.on(
      "user:offline",
      ({ userId, lastSeen }: { userId: string; lastSeen: string }) => {
        setUserOnlineStatus(userId, false, lastSeen);
      }
    );

    socket.on("message:receive", (msg: ChatMessage) => {
      addMessage(msg, currentUserId);
      if (msg.senderId !== currentUserId) {
        socket.emit("message:delivered", {
          messageId: msg.id,
          conversationId: msg.conversationId,
        });
        if (useChatStore.getState().activeConversationId === msg.conversationId) {
          socket.emit("message:seen", { conversationId: msg.conversationId });
        }
      }
    });

    socket.on(
      "message:delete",
      ({ conversationId, messageId }: { conversationId: string; messageId: string }) => {
        markMessageDeleted(conversationId, messageId);
      }
    );

    socket.on(
      "message:delivered",
      ({ conversationId, messageId }: { conversationId: string; messageId: string }) => {
        updateMessageStatus(conversationId, [messageId], "delivered");
      }
    );

    socket.on(
      "message:seen",
      ({
        conversationId,
        messageIds,
      }: {
        conversationId: string;
        messageIds: string[];
      }) => {
        updateMessageStatus(conversationId, messageIds, "seen");
      }
    );

    socket.on(
      "typing:start",
      ({ conversationId, userId }: { conversationId: string; userId: string }) => {
        if (userId !== currentUserId) setTyping(conversationId, true);
      }
    );

    socket.on(
      "typing:stop",
      ({ conversationId, userId }: { conversationId: string; userId: string }) => {
        if (userId !== currentUserId) setTyping(conversationId, false);
      }
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
      registerActiveSocket(null);
    };
  }, [
    currentUserId,
    setConnected,
    setUserOnlineStatus,
    addMessage,
    markMessageDeleted,
    updateMessageStatus,
    setTyping,
  ]);

  // Search users
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`, {
          credentials: "include",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setSearchResults(data.users || []);
      } catch {
        if (!cancelled) setSearchResults([]);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConversationId) return;
    socketRef.current?.emit("conversation:join", activeConversationId);
    socketRef.current?.emit("message:seen", {
      conversationId: activeConversationId,
    });
    clearUnread(activeConversationId);

    async function loadMsgs() {
      setLoadingMsgs(true);
      try {
        const res = await fetch(
          `/api/conversations/${activeConversationId}/messages`,
          { credentials: "include" }
        );
        if (res.ok) {
          const data = await res.json();
          setMessages(activeConversationId!, data.messages || []);
        }
      } finally {
        setLoadingMsgs(false);
      }
    }
    loadMsgs();
  }, [activeConversationId, clearUnread, setMessages]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, isActiveUserTyping]);

  async function startConversationWith(otherUser: ChatUser) {
    const existing = conversations.find((c) => c.otherUser?.id === otherUser.id);
    if (existing) {
      setActiveConversationId(existing.id);
      setSearchQuery("");
      return;
    }

    const res = await fetch("/api/conversations", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: otherUser.id }),
    });
    if (res.ok) {
      const { conversation } = await res.json();
      setConversations([
        {
          id: conversation.id,
          updatedAt: conversation.updatedAt,
          otherUser,
          lastMessage: null,
          unreadCount: 0,
        },
        ...conversations,
      ]);
      setActiveConversationId(conversation.id);
      setSearchQuery("");
    }
  }

  function handleTyping(val: string) {
    setText(val);
    if (!activeConversationId || !socketRef.current) return;

    socketRef.current.emit("typing:start", {
      conversationId: activeConversationId,
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit("typing:stop", {
        conversationId: activeConversationId,
      });
    }, 1500);
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !activeConv || !socketRef.current) return;

    socketRef.current.emit("message:send", {
      conversationId: activeConv.id,
      recipientId: activeConv.otherUser.id,
      text: text.trim(),
      replyToId: replyingTo?.id,
    });

    socketRef.current.emit("typing:stop", { conversationId: activeConv.id });
    setText("");
    setReplyingTo(null);
    setShowEmoji(false);
  }

  function handleDeleteMessage(messageId: string) {
    if (!activeConversationId || !socketRef.current) return;
    socketRef.current.emit("message:delete", {
      messageId,
      conversationId: activeConversationId,
    });
  }

  function handleEmojiClick(emojiData: EmojiClickData) {
    setText((prev) => prev + emojiData.emoji);
  }

  const filteredConversations = conversations.filter((c) =>
    c.otherUser?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.otherUser?.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Left Sidebar */}
      <aside
        className={`w-full md:w-80 lg:w-96 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col ${
          activeConversationId ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Image src="/logo.png" alt="BaatCheet" width={36} height={36} />
            <span className="font-bold text-lg tracking-tight">BaatCheet</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              title={isConnected ? "Connected" : "Reconnecting..."}
              className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                isConnected
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
              }`}
            >
              {isConnected ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {isConnected ? "Live" : "Offline"}
            </span>
            <Link
              href="/settings"
              className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchResults([]);
              }}
              placeholder="Search chats or users..."
              className="w-full rounded-lg bg-zinc-100 dark:bg-zinc-800 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* User Search Results or Recent Conversations */}
        <div className="flex-1 overflow-y-auto">
          {searchQuery.trim() && searchResults.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 text-xs font-semibold text-zinc-400 uppercase">
                People
              </p>
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  onClick={() => startConversationWith(u)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left transition"
                >
                  <div className="relative h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center font-semibold text-indigo-600 dark:text-indigo-300 overflow-hidden shrink-0">
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      u.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{u.name}</p>
                    <p className="text-xs text-zinc-500 truncate">@{u.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {loadingConvs ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="h-11 w-11 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded" />
                    <div className="h-3 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              No conversations yet. Search for a user above to start chatting!
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredConversations.map((c) => {
                const isActive = c.id === activeConversationId;
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveConversationId(c.id)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition ${
                      isActive
                        ? "bg-indigo-50 dark:bg-indigo-950/60"
                        : "hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    }`}
                  >
                    <div className="relative h-11 w-11 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center font-semibold text-indigo-600 dark:text-indigo-300 overflow-hidden shrink-0">
                      {c.otherUser?.avatarUrl ? (
                        <img
                          src={c.otherUser.avatarUrl}
                          alt={c.otherUser.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        c.otherUser?.name?.charAt(0).toUpperCase()
                      )}
                      {c.otherUser?.isOnline && (
                        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold truncate">
                          {c.otherUser?.name}
                        </p>
                        {c.unreadCount > 0 && (
                          <span className="ml-2 px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-indigo-600 text-white">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {c.lastMessage
                          ? c.lastMessage.isDeleted
                            ? "This message was deleted"
                            : c.lastMessage.text
                          : "Start a conversation"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right Panel: Active Chat */}
      <main
        className={`flex-1 flex flex-col bg-zinc-50 dark:bg-zinc-950 ${
          activeConversationId ? "flex" : "hidden md:flex"
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="h-16 w-16 rounded-2xl bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4">
              <MessageSquare className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-semibold">Welcome to BaatCheet</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mt-1">
              Select a conversation from the sidebar or search for a user to start
              messaging in real time.
            </p>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3">
              <button
                onClick={() => setActiveConversationId(null)}
                className="md:hidden p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="relative h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center font-semibold text-indigo-600 dark:text-indigo-300 overflow-hidden">
                {activeConv.otherUser?.avatarUrl ? (
                  <img
                    src={activeConv.otherUser.avatarUrl}
                    alt={activeConv.otherUser.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  activeConv.otherUser?.name?.charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <h2 className="text-sm font-semibold">
                  {activeConv.otherUser?.name}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {isActiveUserTyping
                    ? "Typing..."
                    : activeConv.otherUser?.isOnline
                    ? "Online"
                    : `Last seen ${new Date(
                        activeConv.otherUser?.lastSeen
                      ).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`}
                </p>
              </div>
            </header>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingMsgs ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`h-12 w-48 rounded-2xl animate-pulse bg-zinc-200 dark:bg-zinc-800 ${
                        i % 2 === 0 ? "ml-auto" : ""
                      }`}
                    />
                  ))}
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMine = msg.senderId === currentUserId;
                  const repliedMsg = msg.replyToId
                    ? activeMessages.find((m) => m.id === msg.replyToId)
                    : null;

                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`relative max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-xs transition ${
                          isMine
                            ? "bg-indigo-600 text-white rounded-br-sm"
                            : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-bl-sm"
                        }`}
                      >
                        {repliedMsg && (
                          <div className="mb-1.5 rounded-lg bg-black/10 dark:bg-white/10 px-2.5 py-1 text-xs opacity-85 border-l-2 border-current">
                            {repliedMsg.isDeleted
                              ? "This message was deleted"
                              : repliedMsg.text}
                          </div>
                        )}
                        <p className={msg.isDeleted ? "italic opacity-70" : ""}>
                          {msg.text}
                        </p>
                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMine &&
                            (msg.status === "seen" ? (
                              <CheckCheck className="h-3.5 w-3.5 text-sky-300" />
                            ) : msg.status === "delivered" ? (
                              <CheckCheck className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            ))}
                        </div>

                        {/* Hover Actions */}
                        {!msg.isDeleted && (
                          <div
                            className={`absolute top-1 hidden group-hover:flex items-center gap-1 ${
                              isMine ? "-left-14" : "-right-8"
                            }`}
                          >
                            <button
                              onClick={() => setReplyingTo(msg)}
                              className="p-1 rounded-full bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shadow-xs hover:text-indigo-600"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                            {isMine && (
                              <button
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="p-1 rounded-full bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shadow-xs hover:text-red-600"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Banner */}
            {replyingTo && (
              <div className="px-4 py-2 bg-zinc-100 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                <div className="truncate">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    Replying to:{" "}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {replyingTo.text}
                  </span>
                </div>
                <button
                  onClick={() => setReplyingTo(null)}
                  className="p-1 hover:text-red-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={handleSend}
              className="relative p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-2"
            >
              {showEmoji && (
                <div className="absolute bottom-16 left-3 z-50">
                  <EmojiPicker onEmojiClick={handleEmojiClick} />
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowEmoji((v) => !v)}
                className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Emoji"
              >
                <Smile className="h-5 w-5" />
              </button>
              <input
                type="text"
                value={text}
                onChange={(e) => handleTyping(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={!text.trim()}
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
