import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { eq, and, ne, or } from "drizzle-orm";
import { auth } from "./src/lib/auth";
import { db } from "./src/db";
import { blockedUsers, user, conversations, messages } from "./src/db/schema";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();

// Track active socket IDs per userId (supports multiple tabs)
const onlineUsers = new Map<string, Set<string>>();

app.prepare().then(() => {
  const httpServer = createServer(handler);

  const io = new Server(httpServer, {
    pingInterval: 10000,
    pingTimeout: 5000,
    cors: {
      origin: process.env.BETTER_AUTH_URL || `http://${hostname}:${port}`,
      credentials: true,
    },
  });

  // Reset stale online statuses on server boot
  db.update(user)
    .set({ isOnline: false })
    .then(() => console.log("> Reset stale online statuses"))
    .catch((err) => console.error("Failed to reset online statuses:", err));

  // Verify Better Auth session on Socket.IO handshake
  io.use(async (socket, nextErr) => {
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(socket.handshake.headers)) {
        if (typeof value === "string") {
          headers.set(key, value);
        } else if (Array.isArray(value)) {
          headers.set(key, value.join(", "));
        }
      }

      const session = await auth.api.getSession({ headers });
      if (!session?.user) {
        return nextErr(new Error("Unauthorized"));
      }

      socket.data.user = session.user;
      nextErr();
    } catch (err) {
      console.error("Socket auth error:", err);
      nextErr(new Error("Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const currentUser = socket.data.user as { id: string; name: string };
    const userId = currentUser.id;

    // Join personal room for direct notifications
    socket.join(`user:${userId}`);

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    const userSockets = onlineUsers.get(userId)!;
    const wasOffline = userSockets.size === 0;
    userSockets.add(socket.id);

    if (wasOffline) {
      await db
        .update(user)
        .set({ isOnline: true, lastSeen: new Date() })
        .where(eq(user.id, userId));

      const blockRows = await db
        .select({
          blockerId: blockedUsers.blockerId,
          blockedId: blockedUsers.blockedId,
        })
        .from(blockedUsers)
        .where(
          or(
            eq(blockedUsers.blockerId, userId),
            eq(blockedUsers.blockedId, userId)
          )
        );

      const blockedSet = new Set<string>();
      for (const b of blockRows) {
        blockedSet.add(b.blockerId === userId ? b.blockedId : b.blockerId);
      }

      for (const otherId of onlineUsers.keys()) {
        if (otherId !== userId && !blockedSet.has(otherId)) {
          io.to(`user:${otherId}`).emit("user:online", { userId, isOnline: true });
        }
      }
    }

    // Join a specific 1-to-1 conversation room
    socket.on("conversation:join", (conversationId: string) => {
      if (conversationId) {
        socket.join(`conv:${conversationId}`);
      }
    });

    // Send a message
    socket.on(
      "message:send",
      async (
        payload: {
          conversationId: string;
          recipientId: string;
          text: string;
          replyToId?: string;
        },
        callback?: (res: { ok: boolean; message?: unknown; error?: string }) => void
      ) => {
        try {
          const { conversationId, recipientId, text, replyToId } = payload;
          if (!conversationId || !text?.trim()) {
            callback?.({ ok: false, error: "Invalid message payload" });
            return;
          }

          let isBlockedByRecipient = false;
          if (recipientId) {
            const [blockedByMe] = await db
              .select({ id: blockedUsers.id })
              .from(blockedUsers)
              .where(
                and(
                  eq(blockedUsers.blockerId, userId),
                  eq(blockedUsers.blockedId, recipientId)
                )
              )
              .limit(1);

            if (blockedByMe) {
              callback?.({ ok: false, error: "Unblock this user to send a message." });
              return;
            }

            const [blockedByThem] = await db
              .select({ id: blockedUsers.id })
              .from(blockedUsers)
              .where(
                and(
                  eq(blockedUsers.blockerId, recipientId),
                  eq(blockedUsers.blockedId, userId)
                )
              )
              .limit(1);

            isBlockedByRecipient = Boolean(blockedByThem);
          }

          const recipientOnline = !isBlockedByRecipient && onlineUsers.has(recipientId);
          const initialStatus = recipientOnline ? "delivered" : "sent";

          const [created] = await db
            .insert(messages)
            .values({
              conversationId,
              senderId: userId,
              text: text.trim(),
              replyToId: replyToId || null,
              status: initialStatus,
            })
            .returning();

          if (isBlockedByRecipient) {
            // WhatsApp behavior: sender sees single-tick "sent", recipient never receives it
            socket.emit("message:receive", created);
            callback?.({ ok: true, message: created });
            return;
          }

          await db
            .update(conversations)
            .set({
              lastMessageId: created.id,
              updatedAt: new Date(),
            })
            .where(eq(conversations.id, conversationId));

          io.to(`conv:${conversationId}`).emit("message:receive", created);
          if (recipientId) {
            io.to(`user:${recipientId}`).emit("message:receive", created);
          }

          callback?.({ ok: true, message: created });
        } catch (err) {
          console.error("message:send error:", err);
          callback?.({ ok: false, error: "Failed to send message" });
        }
      }
    );

    // Delete own message
    socket.on(
      "message:delete",
      async (payload: { messageId: string; conversationId: string }) => {
        try {
          const { messageId, conversationId } = payload;
          const [deleted] = await db
            .update(messages)
            .set({ isDeleted: true, text: "This message was deleted" })
            .where(and(eq(messages.id, messageId), eq(messages.senderId, userId)))
            .returning();

          if (deleted) {
            io.to(`conv:${conversationId}`).emit("message:delete", {
              messageId: deleted.id,
              conversationId,
            });
          }
        } catch (err) {
          console.error("message:delete error:", err);
        }
      }
    );

    // Mark message(s) as delivered
    socket.on(
      "message:delivered",
      async (payload: { messageId: string; conversationId: string }) => {
        try {
          const { messageId, conversationId } = payload;
          const [updated] = await db
            .update(messages)
            .set({ status: "delivered" })
            .where(and(eq(messages.id, messageId), eq(messages.status, "sent")))
            .returning();

          if (updated) {
            io.to(`conv:${conversationId}`).emit("message:delivered", {
              messageId: updated.id,
              conversationId,
            });
          }
        } catch (err) {
          console.error("message:delivered error:", err);
        }
      }
    );

    // Mark all unread messages in a conversation as seen
    socket.on("message:seen", async (payload: { conversationId: string }) => {
      try {
        const { conversationId } = payload;
        const updated = await db
          .update(messages)
          .set({ status: "seen" })
          .where(
            and(
              eq(messages.conversationId, conversationId),
              ne(messages.senderId, userId),
              ne(messages.status, "seen")
            )
          )
          .returning({ id: messages.id });

        if (updated.length > 0) {
          io.to(`conv:${conversationId}`).emit("message:seen", {
            conversationId,
            messageIds: updated.map((m) => m.id),
            seenBy: userId,
          });
        }
      } catch (err) {
        console.error("message:seen error:", err);
      }
    });

    // Typing indicators
    socket.on("typing:start", (payload: { conversationId: string }) => {
      socket.to(`conv:${payload.conversationId}`).emit("typing:start", {
        conversationId: payload.conversationId,
        userId,
      });
    });

    socket.on("typing:stop", (payload: { conversationId: string }) => {
      socket.to(`conv:${payload.conversationId}`).emit("typing:stop", {
        conversationId: payload.conversationId,
        userId,
      });
    });

    // Disconnect & offline status
    socket.on("disconnect", async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          const lastSeen = new Date();
          await db
            .update(user)
            .set({ isOnline: false, lastSeen })
            .where(eq(user.id, userId));

          io.emit("user:offline", { userId, isOnline: false, lastSeen });
        }
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`> BaatCheet ready on http://${hostname}:${port}`);
  });
});
