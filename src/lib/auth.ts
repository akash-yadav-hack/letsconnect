import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    async sendResetPassword({ user, url }) {
      // In production, integrate Resend or Nodemailer here
      console.log(`[BaatCheet] Password reset link for ${user.email}: ${url}`);
    },
  },
  user: {
    additionalFields: {
      username: {
        type: "string",
        required: true,
        input: true,
      },
      bio: {
        type: "string",
        required: false,
        defaultValue: "Hey there! I am using BaatCheet.",
      },
      avatarUrl: {
        type: "string",
        required: false,
      },
      isOnline: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
      lastSeen: {
        type: "date",
        required: false,
      },
    },
  },
  plugins: [username()],
});
