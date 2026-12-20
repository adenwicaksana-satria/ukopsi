import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData, getBootstrapIfChanged } from "@/actions/bootstrap";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rev = searchParams.get("rev");
    const light = searchParams.get("light") !== "0";
    if (rev) {
      const data = await getBootstrapIfChanged(rev, light);
      return NextResponse.json(data);
    }
    const data = await getBootstrapData(false, light);
    return NextResponse.json(data);
  } catch (err) {
    console.error("Bootstrap API error:", err);
    return NextResponse.json(
      { ok: false, error: String(err) },
      { status: 500 }
    );
  }
}
