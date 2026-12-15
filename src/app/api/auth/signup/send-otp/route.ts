import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "@/db";
import { user, verification } from "@/db/schema";
import { sendOtpEmail } from "@/lib/mailer";

const schema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();

    const [existing] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const identifier = `signup:${email}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.delete(verification).where(eq(verification.identifier, identifier));
    await db.insert(verification).values({
      id: crypto.randomUUID(),
      identifier,
      value: otp,
      expiresAt,
    });

    await sendOtpEmail({ to: email, otp, purpose: "signup" });

    return NextResponse.json({
      ok: true,
      message: "OTP sent to your email.",
    });
  } catch (error) {
    console.error("POST /api/auth/signup/send-otp error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to send OTP. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
