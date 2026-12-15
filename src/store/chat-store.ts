import { create } from "zustand";

export interface ChatUser {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  isOnline: boolean;
  lastSeen: string | Date;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  replyToId: string | null;
  status: "sent" | "delivered" | "seen";
  isDeleted: boolean;
  createdAt: string | Date;
}

export interface ConversationItem {
  id: string;
  updatedAt: string | Date;
  otherUser: ChatUser;
  lastMessage: ChatMessage | null;
  unreadCount: number;
}

interface ChatState {
  conversations: ConversationItem[];
  activeConversationId: string | null;
  messages: Record<string, ChatMessage[]>;
  typingUsers: Record<string, boolean>; // conversationId -> isOtherTyping
  isConnected: boolean;
  replyingTo: ChatMessage | null;

  setConnected: (connected: boolean) => void;
  setConversations: (convs: ConversationItem[]) => void;
  setActiveConversationId: (id: string | null) => void;
  setMessages: (conversationId: string, msgs: ChatMessage[]) => void;
  addMessage: (msg: ChatMessage, currentUserId?: string) => void;
  markMessageDeleted: (conversationId: string, messageId: string) => void;
  updateMessageStatus: (
    conversationId: string,
    messageIds: string[],
    status: "delivered" | "seen"
  ) => void;
  setTyping: (conversationId: string, isTyping: boolean) => void;
  setUserOnlineStatus: (
    userId: string,
    isOnline: boolean,
    lastSeen?: string | Date
  ) => void;
  clearUnread: (conversationId: string) => void;
  setReplyingTo: (msg: ChatMessage | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  typingUsers: {},
  isConnected: false,
  replyingTo: null,

  setConnected: (connected) => set({ isConnected: connected }),

  setConversations: (conversations) => set({ conversations }),

  setActiveConversationId: (id) => set({ activeConversationId: id, replyingTo: null }),

  setMessages: (conversationId, msgs) =>
    set((state) => ({
      messages: { ...state.messages, [conversationId]: msgs },
    })),

  addMessage: (msg, currentUserId) =>
    set((state) => {
      const existing = state.messages[msg.conversationId] || [];
      if (existing.some((m) => m.id === msg.id)) return state;

      const updatedMsgs = [...existing, msg];
      const isCurrentActive = state.activeConversationId === msg.conversationId;
      const isFromOther = currentUserId ? msg.senderId !== currentUserId : false;

      const updatedConvs = state.conversations.map((c) => {
        if (c.id !== msg.conversationId) return c;
        return {
          ...c,
          lastMessage: msg,
          updatedAt: msg.createdAt,
          unreadCount:
            isFromOther && !isCurrentActive ? c.unreadCount + 1 : c.unreadCount,
        };
      });

      updatedConvs.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

      return {
        messages: { ...state.messages, [msg.conversationId]: updatedMsgs },
        conversations: updatedConvs,
      };
    }),

  markMessageDeleted: (conversationId, messageId) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: (state.messages[conversationId] || []).map((m) =>
          m.id === messageId
            ? { ...m, isDeleted: true, text: "This message was deleted" }
            : m
        ),
      },
    })),

  updateMessageStatus: (conversationId, messageIds, status) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: (state.messages[conversationId] || []).map((m) =>
          messageIds.includes(m.id) ? { ...m, status } : m
        ),
      },
    })),

  setTyping: (conversationId, isTyping) =>
    set((state) => ({
      typingUsers: { ...state.typingUsers, [conversationId]: isTyping },
    })),

  setUserOnlineStatus: (userId, isOnline, lastSeen) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.otherUser?.id === userId
          ? {
              ...c,
              otherUser: {
                ...c.otherUser,
                isOnline,
                lastSeen: lastSeen ?? c.otherUser.lastSeen,
              },
            }
          : c
      ),
    })),

  clearUnread: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    })),

  setReplyingTo: (msg) => set({ replyingTo: msg }),
}));
