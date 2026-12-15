import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user } from "@/db/schema";

const loginSchema = z.object({
  identifier: z.string().min(1, "Email or username is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const trimmed = identifier.trim();

    // Resolve email if username was provided
    let email = trimmed.toLowerCase();
    if (!trimmed.includes("@")) {
      const cleanUsername = trimmed.replace(/^@/, "").toLowerCase();
      const [found] = await db
        .select({ email: user.email })
        .from(user)
        .where(or(eq(user.username, cleanUsername), eq(user.email, cleanUsername)))
        .limit(1);

      if (!found) {
        return NextResponse.json(
          { error: "Invalid email/username or password" },
          { status: 401 }
        );
      }
      email = found.email;
    }

    const response = await auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { error: data.message || "Invalid email/username or password" },
        { status: response.status }
      );
    }

    // Normalize response for the frontend while preserving auth cookies.
    const nextRes = NextResponse.json({
      token: data.token ?? null,
      user: data.user ?? null,
    });
    response.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (k === "set-cookie") {
        nextRes.headers.append("set-cookie", value);
      }
    });
    // Fallback for environments where getSetCookie is available.
    const anyHeaders = response.headers as Headers & { getSetCookie?: () => string[] };
    if (typeof anyHeaders.getSetCookie === "function") {
      for (const cookie of anyHeaders.getSetCookie()) {
        nextRes.headers.append("set-cookie", cookie);
      }
    }
    return nextRes;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Failed to sign in. Please try again." },
      { status: 500 }
    );
  }
}
