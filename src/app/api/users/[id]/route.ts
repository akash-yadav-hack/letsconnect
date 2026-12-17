import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { blockedUsers, user } from "@/db/schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const [found] = await db
      .select({
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        emailVerified: user.emailVerified,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, id))
      .limit(1);

    if (!found) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [blockRow] = await db
      .select({ id: blockedUsers.id })
      .from(blockedUsers)
      .where(
        or(
          and(
            eq(blockedUsers.blockerId, session.user.id),
            eq(blockedUsers.blockedId, id)
          ),
          and(
            eq(blockedUsers.blockerId, id),
            eq(blockedUsers.blockedId, session.user.id)
          )
        )
      )
      .limit(1);

    if (blockRow) {
      return NextResponse.json({
        user: {
          ...found,
          avatarUrl: null,
          isOnline: false,
          lastSeen: null,
        },
      });
    }

    return NextResponse.json({ user: found });
  } catch (error) {
    console.error("GET /api/users/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch user profile" },
      { status: 500 }
    );
  }
}
