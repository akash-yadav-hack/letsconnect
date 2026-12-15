import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user, verification } from "@/db/schema";

const schema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit number"),
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const username = parsed.data.username.toLowerCase().trim();
    const { otp, fullName, password } = parsed.data;
    const identifier = `signup:${email}`;

    const [record] = await db
      .select()
      .from(verification)
      .where(
        and(
          eq(verification.identifier, identifier),
          eq(verification.value, otp),
          gt(verification.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!record) {
      return NextResponse.json(
        { error: "Invalid or expired OTP." },
        { status: 400 }
      );
    }

    const [existingUser] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.username, username))
      .limit(1);

    if (existingUser) {
      return NextResponse.json(
        { error: "Username is already taken." },
        { status: 409 }
      );
    }

    const [existingEmail] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const response = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: fullName.trim(),
        username,
      },
      asResponse: true,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { error: data.message || "Failed to create account." },
        { status: response.status }
      );
    }

    await db
      .update(user)
      .set({ emailVerified: true, isVerified: true })
      .where(eq(user.email, email));

    await db.delete(verification).where(eq(verification.identifier, identifier));

    const nextRes = NextResponse.json({
      token: data.token ?? null,
      user: data.user ?? null,
    });
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") {
        nextRes.headers.append("set-cookie", value);
      }
    });
    const anyHeaders = response.headers as Headers & { getSetCookie?: () => string[] };
    if (typeof anyHeaders.getSetCookie === "function") {
      for (const cookie of anyHeaders.getSetCookie()) {
        nextRes.headers.append("set-cookie", cookie);
      }
    }
    return nextRes;
  } catch (error) {
    console.error("POST /api/auth/signup/verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify and create account." },
      { status: 500 }
    );
  }
}
