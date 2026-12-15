import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user, account, verification } from "@/db/schema";

const schema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit number"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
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
    const { otp, newPassword } = parsed.data;
    const identifier = `reset:${email}`;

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

    const [foundUser] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (!foundUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const ctx = await auth.$context;
    const hashedPassword = await ctx.password.hash(newPassword);

    await db
      .update(account)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(
        and(
          eq(account.userId, foundUser.id),
          eq(account.providerId, "credential")
        )
      );

    await db.delete(verification).where(eq(verification.identifier, identifier));

    return NextResponse.json({
      ok: true,
      message: "Password reset successfully!",
    });
  } catch (error) {
    console.error("POST /api/auth/forgot-password/reset error:", error);
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
