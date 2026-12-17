import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { blockedUsers } from "@/db/schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id: otherId } = await context.params;
    const me = session.user.id;

    const [byMe] = await db
      .select({ id: blockedUsers.id })
      .from(blockedUsers)
      .where(
        and(eq(blockedUsers.blockerId, me), eq(blockedUsers.blockedId, otherId))
      )
      .limit(1);

    const [byThem] = await db
      .select({ id: blockedUsers.id })
      .from(blockedUsers)
      .where(
        and(eq(blockedUsers.blockerId, otherId), eq(blockedUsers.blockedId, me))
      )
      .limit(1);

    return NextResponse.json({
      isBlockedByMe: Boolean(byMe),
      isBlockedByThem: Boolean(byThem),
    });
  } catch (error) {
    console.error("GET /api/users/[id]/block error:", error);
    return NextResponse.json(
      { error: "Failed to check block status" },
      { status: 500 }
    );
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id: otherId } = await context.params;
    const me = session.user.id;

    if (me === otherId) {
      return NextResponse.json(
        { error: "Cannot block yourself" },
        { status: 400 }
      );
    }

    await db
      .insert(blockedUsers)
      .values({ blockerId: me, blockedId: otherId })
      .onConflictDoNothing();

    return NextResponse.json({ ok: true, blocked: true });
  } catch (error) {
    console.error("POST /api/users/[id]/block error:", error);
    return NextResponse.json(
      { error: "Failed to block user" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id: otherId } = await context.params;
    const me = session.user.id;

    await db
      .delete(blockedUsers)
      .where(
        and(eq(blockedUsers.blockerId, me), eq(blockedUsers.blockedId, otherId))
      );

    return NextResponse.json({ ok: true, blocked: false });
  } catch (error) {
    console.error("DELETE /api/users/[id]/block error:", error);
    return NextResponse.json(
      { error: "Failed to unblock user" },
      { status: 500 }
    );
  }
}
