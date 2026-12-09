import { stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MODEL_URL = "/models/superbike-custom.glb";

export async function GET() {
  const modelPath =
    process.env.SUPERBIKE_MODEL_PATH || path.join(process.cwd(), "public", "models", "superbike-custom.glb");
  try {
    const info = await stat(modelPath);
    if (!info.isFile() || info.size <= 0) {
      return NextResponse.json({ available: false, url: null });
    }
    return NextResponse.json({ available: true, url: MODEL_URL, size: info.size });
  } catch {
    return NextResponse.json({ available: false, url: null });
  }
}
