import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function POST() {
  try {
    const response = await auth.api.signOut({
      headers: await headers(),
      asResponse: true,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.message || "Failed to log out" },
        { status: response.status }
      );
    }

    const nextRes = NextResponse.json({ ok: true });
    const anyHeaders = response.headers as Headers & {
      getSetCookie?: () => string[];
    };

    if (typeof anyHeaders.getSetCookie === "function") {
      for (const cookie of anyHeaders.getSetCookie()) {
        nextRes.headers.append("set-cookie", cookie);
      }
    } else {
      const cookie = response.headers.get("set-cookie");
      if (cookie) {
        nextRes.headers.append("set-cookie", cookie);
      }
    }

    return nextRes;
  } catch (error) {
    console.error("POST /api/auth/logout error:", error);
    return NextResponse.json(
      { error: "Failed to log out" },
      { status: 500 }
    );
  }
}
