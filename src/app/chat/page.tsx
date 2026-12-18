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
  X,
  Info,
  Image as ImageIcon,
  Loader2,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useSession } from "@/lib/auth-client";
import { ProtectedRoute } from "@/components/route-guards";
import { SettingsDrawer } from "@/components/settings-drawer";
import { ContactInfoDrawer } from "@/components/contact-info-drawer";
import { ChatWallpaper } from "@/components/chat-wallpaper";
import { ConfirmModal } from "@/components/confirm-modal";
import { ImagePreviewModal } from "@/components/image-preview-modal";
import { BaatCheetLogo } from "@/components/BaatCheetLogo";
import { useChatStore, ChatMessage, ChatUser } from "@/store/chat-store";

function formatDateLabel(dateInput: string | Date) {
  const d = new Date(dateInput);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (isToday) return "Today";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function ChatDashboardContent() {
  const { user: currentUser, logout } = useAuth();
  const { data: session } = useSession();
  const currentUserId = currentUser?.id || session?.user?.id;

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
  const [chatFilter, setChatFilter] = useState<"all" | "unread" | "online">("all");
  const [searchResults, setSearchResults] = useState<ChatUser[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deleteConvId, setDeleteConvId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId);
  const activeMessages = activeConversationId
    ? messages[activeConversationId] || []
    : [];

  // `/` focuses search; `Escape` closes active overlay/drawer/chat (WhatsApp-style)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === "Escape") {
        if (lightboxImage) {
          setLightboxImage(null);
        } else if (pendingImageFile) {
          setPendingImageFile(null);
        } else if (showClearConfirm) {
          setShowClearConfirm(false);
        } else if (showEmoji) {
          setShowEmoji(false);
        } else if (replyingTo) {
          setReplyingTo(null);
        } else if (showContactInfo) {
          setShowContactInfo(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else if (activeConversationId) {
          setActiveConversationId(null);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    lightboxImage,
    pendingImageFile,
    showClearConfirm,
    showEmoji,
    replyingTo,
    showContactInfo,
    showSettings,
    activeConversationId,
    setReplyingTo,
    setActiveConversationId,
  ]);

  // Load initial conversations
  useEffect(() => {
    async function loadConvs() {
      try {
        const res = await fetch("/api/conversations", { credentials: "include" });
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

    socket.on("message:receive", async (msg: ChatMessage) => {
      addMessage(msg, currentUserId);
      const hasConv = useChatStore
        .getState()
        .conversations.some((c) => c.id === msg.conversationId);
      if (!hasConv) {
        const res = await fetch("/api/conversations", { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setConversations(data.conversations || []);
        }
      }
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
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.users || []);
      }
    }, 250);
    return () => clearTimeout(timer);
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
  }, [activeMessages.length, typingUsers[activeConversationId || ""]]);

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
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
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

  function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim() || !activeConv || !socketRef.current) return;

    socketRef.current.emit("message:send", {
      conversationId: activeConv.id,
      recipientId: activeConv.otherUser.id,
      text: text.trim(),
      replyToId: replyingTo?.id,
    });

    socketRef.current.emit("typing:stop", { conversationId: activeConv.id });
    setText("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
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

  async function handleClearChat() {
    if (!activeConv) return;
    setShowClearConfirm(false);

    const res = await fetch(`/api/conversations/${activeConv.id}/messages`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      setMessages(activeConv.id, []);
      setConversations(
        conversations.map((c) =>
          c.id === activeConv.id ? { ...c, lastMessage: null, unreadCount: 0 } : c
        )
      );
    }
  }

  async function handleDeleteConversation() {
    if (!deleteConvId) return;
    const id = deleteConvId;
    setDeleteConvId(null);

    const res = await fetch(`/api/conversations/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      setConversations(conversations.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
    }
  }

  function handleEmojiClick(emojiData: EmojiClickData) {
    setText((prev) => prev + emojiData.emoji);
  }

  function handleSelectImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingImageFile(file);
  }

  async function handleConfirmSendImage(finalFile: File, caption: string) {
    if (!activeConv || !socketRef.current) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", finalFile);
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        socketRef.current.emit("message:send", {
          conversationId: activeConv.id,
          recipientId: activeConv.otherUser.id,
          text: `[img]${data.url}[/img]`,
          replyToId: replyingTo?.id,
        });
        if (caption) {
          socketRef.current.emit("message:send", {
            conversationId: activeConv.id,
            recipientId: activeConv.otherUser.id,
            text: caption,
          });
        }
        setReplyingTo(null);
        setPendingImageFile(null);
      }
    } finally {
      setUploadingImage(false);
    }
  }

  const filteredConversations = conversations.filter((c) => {
    const matchesSearch =
      c.otherUser?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.otherUser?.username.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (chatFilter === "unread") return c.unreadCount > 0;
    if (chatFilter === "online") return Boolean(c.otherUser?.isOnline);
    return true;
  });

  return (
    <div className="h-dvh flex bg-[#F4F5F7] dark:bg-[#0B0B0E] text-zinc-900 dark:text-white overflow-hidden transition-colors duration-200">
      {/* Left Sidebar or Settings Drawer */}
      {showSettings ? (
        <SettingsDrawer onClose={() => setShowSettings(false)} />
      ) : (
      <aside
        className={`w-full md:w-[310px] shrink-0 bg-white dark:bg-[#121215] border-r border-zinc-200 dark:border-white/[0.06] flex flex-col ${
          activeConversationId ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Sidebar Top Bar */}
        <div className="h-14 px-4 border-b border-zinc-200 dark:border-white/[0.06] flex items-center justify-between shrink-0">
          <BaatCheetLogo size={32} />
          <span className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500"
              }`}
            />
            {isConnected ? "Live" : "Reconnecting"}
          </span>
        </div>

        {/* Search Input & Filter Pills */}
        <div className="p-3 border-b border-zinc-200 dark:border-white/[0.06] space-y-2.5">
          <div className="relative flex items-center">
            <Search className="h-3.5 w-3.5 absolute left-3 text-zinc-400 dark:text-[#8E8E93]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats or people..."
              className="w-full h-9 rounded-lg bg-zinc-100 dark:bg-[#1A1A1F] border border-zinc-200 dark:border-white/[0.05] focus:border-zinc-400 dark:focus:border-white/20 pl-8 pr-8 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-[#8E8E93] focus:outline-none transition"
            />
            <kbd className="absolute right-2.5 px-1.5 py-0.5 text-[10px] font-mono text-zinc-500 dark:text-[#8E8E93] bg-white dark:bg-white/[0.05] rounded border border-zinc-200 dark:border-white/[0.06]">
              /
            </kbd>
          </div>
          <div className="flex items-center gap-1.5">
            {(["all", "unread", "online"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setChatFilter(f)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize transition ${
                  chatFilter === f
                    ? "bg-slate-900 text-white dark:bg-white/15 dark:text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto py-2">
          {searchQuery.trim() && searchResults.length > 0 && (
            <div className="mb-2">
              <p className="px-4 py-1 text-[11px] font-semibold text-[#8E8E93] uppercase tracking-wider">
                People
              </p>
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  onClick={() => startConversationWith(u)}
                  className="w-[calc(100%-16px)] mx-2 px-3 py-2.5 rounded-xl flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-white/[0.04] text-left transition"
                >
                  <div className="relative h-9 w-9 rounded-full bg-slate-100 dark:bg-[#1C1C21] border border-slate-200 dark:border-white/[0.06] flex items-center justify-center text-sm font-semibold text-slate-700 dark:text-zinc-200 overflow-hidden shrink-0">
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
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {u.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E8E93] truncate">
                      @{u.username}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {loadingConvs ? (
            <div className="px-4 py-2 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="h-10 w-10 rounded-full bg-white/[0.06]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 bg-white/[0.06] rounded" />
                    <div className="h-2.5 w-3/4 bg-white/[0.04] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#8E8E93]">
              No chats yet. Press <kbd className="px-1 py-0.5 bg-white/[0.06] rounded">/</kbd> to find people.
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredConversations.map((c) => {
                const isActive = c.id === activeConversationId;
                return (
                  <div
                    key={c.id}
                    onClick={() => setActiveConversationId(c.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveConversationId(c.id);
                      }
                    }}
                    className={`group relative w-[calc(100%-16px)] mx-2 px-3 py-2.5 rounded-xl flex items-center gap-3 text-left cursor-pointer transition ${
                      isActive
                        ? "bg-slate-100 dark:bg-white/[0.06]"
                        : "hover:bg-slate-100/70 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full bg-[#FF5A5F]" />
                    )}
                    <div className="relative h-10 w-10 rounded-full bg-[#1C1C21] border border-white/[0.06] flex items-center justify-center text-sm font-semibold text-zinc-200 overflow-visible shrink-0">
                      <div className="h-full w-full rounded-full overflow-hidden flex items-center justify-center">
                        {c.otherUser?.avatarUrl ? (
                          <img
                            src={c.otherUser.avatarUrl}
                            alt={c.otherUser.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          c.otherUser?.name?.charAt(0).toUpperCase()
                        )}
                      </div>
                      {c.otherUser?.isOnline && (
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#121215]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {c.otherUser?.name}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {c.lastMessage && (
                            <span className="text-[10px] text-[#8E8E93]">
                              {new Date(c.lastMessage.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          )}
                          {c.unreadCount > 0 && (
                            <span className="h-2 w-2 rounded-full bg-[#FF5A5F]" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConvId(c.id);
                            }}
                            title="Delete Chat"
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-zinc-400 hover:text-red-500 transition"
                            aria-label="Delete Chat"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs truncate mt-0.5">
                        {typingUsers[c.id] ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            typing...
                          </span>
                        ) : c.lastMessage ? (
                          <span className="text-slate-500 dark:text-[#8E8E93]">
                            {c.lastMessage.isDeleted
                              ? "This message was deleted"
                              : c.lastMessage.text.startsWith("[img]") &&
                                c.lastMessage.text.endsWith("[/img]")
                              ? "📷 Photo"
                              : c.lastMessage.text}
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-[#8E8E93]">
                            Start a conversation
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Profile Strip */}
        {currentUser && (
          <div className="p-3 border-t border-zinc-200 dark:border-white/[0.06] flex items-center justify-between gap-2 bg-white dark:bg-[#121215]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-[#1C1C21] border border-zinc-200 dark:border-white/[0.06] flex items-center justify-center text-xs font-semibold text-zinc-700 dark:text-zinc-200 overflow-hidden shrink-0">
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  currentUser.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-[#8E8E93] truncate">
                  @{currentUser.username}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="p-1.5 rounded-lg text-zinc-500 dark:text-[#8E8E93] hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition"
                title="Profile Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={logout}
                className="p-1.5 rounded-lg text-zinc-500 dark:text-[#8E8E93] hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition"
                title="Log Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
      )}

      {/* Main Chat Canvas */}
      <main
        className={`relative overflow-hidden flex-1 flex flex-col ${
          activeConversationId ? "flex" : "hidden md:flex"
        }`}
      >
        <ChatWallpaper />
        {!activeConv ? (
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 text-center">
            <BaatCheetLogo size={56} showWordmark={false} className="mb-4" />
            <h2 className="text-base font-semibold text-white">
              Select a conversation
            </h2>
            <p className="text-xs text-[#8E8E93] max-w-xs mt-1">
              Choose a chat from the sidebar or press <kbd className="px-1 py-0.5 bg-white/[0.06] rounded">/</kbd> to search for someone.
            </p>
          </div>
        ) : (
          <>
            {/* Frosted Glass Chat Header */}
            <header className="relative z-10 h-14 px-4 border-b border-zinc-200 dark:border-white/[0.06] bg-white/80 dark:bg-[#121215]/80 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setActiveConversationId(null)}
                  className="md:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowContactInfo((v) => !v)}
                  className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 transition"
                >
                  <div className="relative h-9 w-9 rounded-full bg-[#1C1C21] border border-white/[0.06] flex items-center justify-center text-sm font-semibold text-zinc-200 overflow-hidden shrink-0">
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
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 leading-tight truncate">
                      {activeConv.otherUser?.name}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {typingUsers[activeConv.id]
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
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowContactInfo((v) => !v)}
                  title="Contact Info"
                  className="p-2 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition"
                  aria-label="Contact Info"
                >
                  <Info className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  title="Clear Chat"
                  className="p-2 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition"
                  aria-label="Clear Chat"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Message Feed */}
            <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4">
              {loadingMsgs ? (
                <div className="space-y-3 max-w-3xl mx-auto">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`h-10 w-44 rounded-2xl animate-pulse bg-[#1C1C21] ${
                        i % 2 === 0 ? "ml-auto" : ""
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <div className="max-w-3xl mx-auto flex flex-col">
                  {activeMessages.length > 0 && (
                    <div className="flex justify-center my-3 relative z-10">
                      <span className="bg-white/90 backdrop-blur-sm text-slate-600 border border-slate-200 dark:bg-[#18181D]/90 dark:text-zinc-300 dark:border-white/[0.08] text-[11px] px-3 py-1 rounded-full">
                        {formatDateLabel(activeMessages[0].createdAt)}
                      </span>
                    </div>
                  )}

                  {activeMessages.map((msg, idx) => {
                    const msgAny = msg as unknown as {
                      senderId?: string | { _id?: string; id?: string };
                      sender?: { _id?: string; id?: string } | string;
                    };
                    const userAny = currentUser as unknown as { _id?: string; id?: string } | null;
                    const rawSender =
                      (typeof msgAny.senderId === "object"
                        ? msgAny.senderId?._id || msgAny.senderId?.id
                        : msgAny.senderId) ||
                      (typeof msgAny.sender === "object"
                        ? msgAny.sender?._id || msgAny.sender?.id
                        : msgAny.sender) ||
                      "";
                    const myId = String(
                      userAny?._id || userAny?.id || session?.user?.id || ""
                    );
                    const isMine = Boolean(myId && String(rawSender) === myId);
                    const prev = activeMessages[idx - 1];
                    const next = activeMessages[idx + 1];

                    const sameAsPrev =
                      prev &&
                      prev.senderId === msg.senderId &&
                      new Date(msg.createdAt).getTime() -
                        new Date(prev.createdAt).getTime() <
                        120000;

                    const sameAsNext =
                      next &&
                      next.senderId === msg.senderId &&
                      new Date(next.createdAt).getTime() -
                        new Date(msg.createdAt).getTime() <
                        120000;

                    let radiusClass = "rounded-2xl";
                    if (!sameAsPrev && sameAsNext) {
                      radiusClass = isMine
                        ? "rounded-2xl rounded-br-[4px]"
                        : "rounded-2xl rounded-bl-[4px]";
                    } else if (sameAsPrev && sameAsNext) {
                      radiusClass = isMine
                        ? "rounded-2xl rounded-r-[4px]"
                        : "rounded-2xl rounded-l-[4px]";
                    } else if (sameAsPrev && !sameAsNext) {
                      radiusClass = isMine
                        ? "rounded-2xl rounded-tr-[4px]"
                        : "rounded-2xl rounded-tl-[4px]";
                    }

                    const repliedMsg = msg.replyToId
                      ? activeMessages.find((m) => m.id === msg.replyToId)
                      : null;

                    return (
                      <div
                        key={msg.id}
                        className={`group flex items-center gap-2 ${
                          isMine ? "justify-end" : "justify-start"
                        } ${sameAsPrev ? "mt-[3px]" : "mt-3"}`}
                      >
                        {isMine && !msg.isDeleted && (
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-[#18181D] border border-white/[0.06] rounded-full px-1.5 py-0.5">
                            <button
                              onClick={() => setReplyingTo(msg)}
                              className="p-1 text-zinc-400 hover:text-white"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="p-1 text-zinc-400 hover:text-red-400"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        <div
                          className={`max-w-[85%] sm:max-w-[75%] md:max-w-[65%] px-3.5 py-2 text-[14.5px] leading-relaxed relative z-10 ${radiusClass} ${
                            isMine
                              ? "bg-[#4F46E5] text-white shadow-xs dark:bg-[#2F3452]/90 dark:backdrop-blur-md dark:border dark:border-indigo-300/20 dark:shadow-sm"
                              : "bg-white/95 backdrop-blur-sm text-slate-900 border border-slate-200/80 shadow-xs dark:bg-[#1C1C21]/90 dark:backdrop-blur-md dark:text-zinc-100 dark:border-white/[0.08] dark:shadow-sm"
                          }`}
                        >
                          {repliedMsg && (
                            <div className="mb-1.5 rounded-lg bg-black/20 px-2.5 py-1 text-xs text-zinc-300 border-l-2 border-[#FF5A5F]">
                              {repliedMsg.isDeleted
                                ? "This message was deleted"
                                : repliedMsg.text}
                            </div>
                          )}

                          {!msg.isDeleted &&
                          msg.text.startsWith("[img]") &&
                          msg.text.endsWith("[/img]") ? (
                            <div className="space-y-1">
                              <img
                                src={msg.text.slice(5, -6)}
                                alt="Shared photo"
                                onClick={() =>
                                  setLightboxImage(msg.text.slice(5, -6))
                                }
                                className="max-h-64 rounded-xl object-cover cursor-pointer hover:opacity-95 transition"
                              />
                              <div className="flex justify-end">
                                <span className="inline-flex items-center gap-1 text-[10px] text-white/45 select-none">
                                  {new Date(msg.createdAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                  {isMine &&
                                    (msg.status === "seen" ? (
                                      <CheckCheck className="h-3.5 w-3.5 text-sky-400" />
                                    ) : msg.status === "delivered" ? (
                                      <CheckCheck className="h-3.5 w-3.5 text-white/45" />
                                    ) : (
                                      <Check className="h-3.5 w-3.5 text-white/45" />
                                    ))}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <p className={msg.isDeleted ? "italic text-white/50" : ""}>
                              <span>{msg.text}</span>
                              <span className="float-right ml-3 mt-1.5 inline-flex items-center gap-1 text-[10px] text-white/45 select-none">
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                                {isMine &&
                                  (msg.status === "seen" ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-sky-400" />
                                  ) : msg.status === "delivered" ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-white/45" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5 text-white/45" />
                                  ))}
                              </span>
                            </p>
                          )}
                        </div>

                        {!isMine && !msg.isDeleted && (
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center bg-[#18181D] border border-white/[0.06] rounded-full px-1.5 py-0.5">
                            <button
                              onClick={() => setReplyingTo(msg)}
                              className="p-1 text-zinc-400 hover:text-white"
                              title="Reply"
                            >
                              <Reply className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {typingUsers[activeConv.id] && (
                    <div className="flex items-center justify-start mt-3 relative z-10">
                      <div className="bg-white/95 dark:bg-[#1C1C21]/90 border border-slate-200/80 dark:border-white/[0.08] rounded-2xl rounded-bl-[4px] px-3.5 py-2 flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 shadow-xs">
                        <span>{activeConv.otherUser?.name} is typing</span>
                        <span className="flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.3s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.15s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce" />
                        </span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Centered Floating Message Composer */}
            <div className="relative z-10 px-4 pb-4 pt-2 bg-white/80 dark:bg-[#121215]/80 backdrop-blur-md border-t border-zinc-200 dark:border-white/[0.06]">
              <form
                onSubmit={handleSend}
                className="relative max-w-3xl mx-auto rounded-2xl bg-zinc-100 dark:bg-[#18181D] border border-zinc-200 dark:border-white/[0.08] focus-within:border-zinc-400 dark:focus-within:border-white/20 transition"
              >
                {showEmoji && (
                  <div className="absolute bottom-14 left-0 z-50">
                    <EmojiPicker onEmojiClick={handleEmojiClick} />
                  </div>
                )}

                {replyingTo && (
                  <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between text-xs">
                    <div className="truncate">
                      <span className="font-medium text-[#FF5A5F]">
                        Replying to:{" "}
                      </span>
                      <span className="text-zinc-400">{replyingTo.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="p-1 text-zinc-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-end gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    className="p-1.5 rounded-lg text-[#8E8E93] hover:text-white transition shrink-0"
                    aria-label="Emoji"
                  >
                    <Smile className="h-5 w-5" />
                  </button>
                  <label
                    className="cursor-pointer p-1.5 rounded-lg text-[#8E8E93] hover:text-white transition shrink-0"
                    title="Send Photo"
                  >
                    {uploadingImage ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <ImageIcon className="h-5 w-5" />
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleSelectImage}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={text}
                    onChange={(e) => handleTyping(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Write a message..."
                    className="flex-1 resize-none bg-transparent py-1.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-[#8E8E93] focus:outline-none max-h-32"
                  />
                  <button
                    type="submit"
                    disabled={!text.trim()}
                    className="p-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] dark:bg-[#2A2E45] dark:hover:bg-[#343957] disabled:opacity-40 text-white transition shrink-0"
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </main>

      {/* Right Contact Info Drawer */}
      {showContactInfo && activeConv?.otherUser && (
        <ContactInfoDrawer
          userId={activeConv.otherUser.id}
          onClose={() => setShowContactInfo(false)}
          onClearChat={() => setShowClearConfirm(true)}
        />
      )}

      <ConfirmModal
        open={showClearConfirm}
        title="Clear all messages?"
        description="This will permanently delete all messages in this conversation for both participants."
        confirmLabel="Clear Chat"
        onConfirm={handleClearChat}
        onCancel={() => setShowClearConfirm(false)}
      />

      <ConfirmModal
        open={Boolean(deleteConvId)}
        title="Delete this chat?"
        description="This will remove the conversation and all its messages from your chat list."
        confirmLabel="Delete Chat"
        onConfirm={handleDeleteConversation}
        onCancel={() => setDeleteConvId(null)}
      />

      <ImagePreviewModal
        file={pendingImageFile}
        sending={uploadingImage}
        onCancel={() => setPendingImageFile(null)}
        onSend={handleConfirmSendImage}
      />

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
        >
          <img
            src={lightboxImage}
            alt="Full size"
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <ProtectedRoute>
      <ChatDashboardContent />
    </ProtectedRoute>
  );
}
