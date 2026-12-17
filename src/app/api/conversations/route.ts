import { NextRequest, NextResponse, connection } from "next/server";
import { headers } from "next/headers";
import { eq, or, and, desc, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { blockedUsers, conversations, messages, user } from "@/db/schema";

const createConvSchema = z.object({
  participantId: z.string().min(1),
});

export async function GET() {
  try {
    await connection();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const me = session.user.id;

    const convs = await db
      .select()
      .from(conversations)
      .where(
        or(
          eq(conversations.participantOneId, me),
          eq(conversations.participantTwoId, me)
        )
      )
      .orderBy(desc(conversations.updatedAt));

    const enriched = await Promise.all(
      convs.map(async (c) => {
        const otherId =
          c.participantOneId === me ? c.participantTwoId : c.participantOneId;

        const [otherUser] = await db
          .select({
            id: user.id,
            name: user.name,
            username: user.username,
            avatarUrl: user.avatarUrl,
            bio: user.bio,
            isOnline: user.isOnline,
            lastSeen: user.lastSeen,
          })
          .from(user)
          .where(eq(user.id, otherId))
          .limit(1);

        let lastMessage = null;
        if (c.lastMessageId) {
          const [msg] = await db
            .select()
            .from(messages)
            .where(eq(messages.id, c.lastMessageId))
            .limit(1);
          lastMessage = msg || null;
        }

        const [unreadRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(messages)
          .where(
            and(
              eq(messages.conversationId, c.id),
              ne(messages.senderId, me),
              ne(messages.status, "seen")
            )
          );

        const [blockRow] = await db
          .select({ id: blockedUsers.id })
          .from(blockedUsers)
          .where(
            or(
              and(
                eq(blockedUsers.blockerId, me),
                eq(blockedUsers.blockedId, otherId)
              ),
              and(
                eq(blockedUsers.blockerId, otherId),
                eq(blockedUsers.blockedId, me)
              )
            )
          )
          .limit(1);

        const safeOtherUser =
          otherUser && blockRow
            ? { ...otherUser, avatarUrl: null, isOnline: false, lastSeen: null }
            : otherUser;

        return {
          id: c.id,
          updatedAt: c.updatedAt,
          otherUser: safeOtherUser,
          lastMessage,
          unreadCount: unreadRow?.count ?? 0,
        };
      })
    );

    return NextResponse.json({ conversations: enriched });
  } catch (error) {
    console.error("GET /api/conversations error:", error);
    return NextResponse.json(
      { error: "Failed to load conversations" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const me = session.user.id;

    const body = await req.json();
    const parsed = createConvSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid participantId" }, { status: 400 });
    }

    const other = parsed.data.participantId;
    if (other === me) {
      return NextResponse.json(
        { error: "Cannot start a conversation with yourself" },
        { status: 400 }
      );
    }

    const [p1, p2] = me < other ? [me, other] : [other, me];

    const existing = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.participantOneId, p1),
          eq(conversations.participantTwoId, p2)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ conversation: existing[0] });
    }

    const [created] = await db
      .insert(conversations)
      .values({ participantOneId: p1, participantTwoId: p2 })
      .returning();

    return NextResponse.json({ conversation: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/conversations error:", error);
    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 }
    );
  }
}
