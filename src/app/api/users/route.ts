import { NextRequest, NextResponse, connection } from "next/server";
import { headers } from "next/headers";
import { ilike, or, and, ne } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user } from "@/db/schema";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const q = (req.nextUrl.searchParams.get("q")?.trim() || "").replace(/^@+/, "");
    if (q.length < 2) {
      return NextResponse.json({ users: [] });
    }
    const pattern = `%${q}%`;

    const users = await db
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
      .where(
        q
          ? and(
              ne(user.id, session.user.id),
              or(ilike(user.name, pattern), ilike(user.username, pattern))
            )
          : ne(user.id, session.user.id)
      )
      .limit(20);

    return NextResponse.json({ users });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return NextResponse.json({ error: "Failed to search users" }, { status: 500 });
  }
}
