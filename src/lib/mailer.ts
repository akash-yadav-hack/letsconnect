import nodemailer from "nodemailer";

export async function sendOtpEmail({
  to,
  otp,
  purpose,
}: {
  to: string;
  otp: string;
  purpose: "signup" | "reset";
}) {
  const subject =
    purpose === "signup"
      ? "BaatCheet - Verify your email"
      : "BaatCheet - Password Reset OTP";

  const text =
    purpose === "signup"
      ? `Your BaatCheet signup verification code is: ${otp}. It expires in 10 minutes.`
      : `Your BaatCheet password reset code is: ${otp}. It expires in 10 minutes.`;

  // Always log in development as a fallback for local testing.
  if (process.env.NODE_ENV !== "production") {
    console.log(`[BaatCheet][DEV][${purpose}] OTP for ${to}: ${otp}`);
  }

  if (!process.env.SMTP_HOST) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // .env may not exist in production
    }
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[BaatCheet Mailer] SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS). Skipping email send; use the dev OTP log above."
      );
    }
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || `"BaatCheet" <${user}>`,
    to,
    subject,
    text,
  });
}
