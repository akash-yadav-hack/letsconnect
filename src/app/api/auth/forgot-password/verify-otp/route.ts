import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";

const schema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit number"),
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
    const identifier = `reset:${email}`;

    const [record] = await db
      .select()
      .from(verification)
      .where(
        and(
          eq(verification.identifier, identifier),
          eq(verification.value, parsed.data.otp),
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

    return NextResponse.json({ ok: true, message: "OTP verified." });
  } catch (error) {
    console.error("POST /api/auth/forgot-password/verify-otp error:", error);
    return NextResponse.json(
      { error: "Failed to verify OTP." },
      { status: 500 }
    );
  }
}
