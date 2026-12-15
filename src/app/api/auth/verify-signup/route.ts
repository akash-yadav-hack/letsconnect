import { NextResponse } from "next/server";

export { POST } from "../signup/verify/route";

export async function GET() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}
