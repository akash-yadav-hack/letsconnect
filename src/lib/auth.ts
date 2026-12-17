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
    async sendResetPassword() {
      // Handled via /api/auth/forgot-password/* OTP flow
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
