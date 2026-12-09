import { NextResponse, type NextRequest } from "next/server";
import { addPyLoadPackage, deletePyLoadPackage, getPyLoadSnapshot, pyLoadUnavailable, setPyLoadPaused } from "@/lib/pyload";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await getPyLoadSnapshot());
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const rawLinks = Array.isArray(body.urls)
    ? body.urls
    : typeof body.url === "string"
      ? [body.url]
      : [];
  const links = rawLinks.filter((link): link is string => typeof link === "string" && link.trim().length > 0);

  if (links.length === 0) {
    return NextResponse.json({ error: "Se necesita al menos una URL" }, { status: 400 });
  }

  try {
    const name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : `F5 Ghost ${Date.now()}`;
    const packageId = await addPyLoadPackage(name, links);
    return NextResponse.json({ ok: true, packageId, snapshot: await getPyLoadSnapshot() });
  } catch (error) {
    return NextResponse.json({ ok: false, ...pyLoadUnavailable(error) }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }
  if (typeof body.paused !== "boolean") {
    return NextResponse.json({ error: "El campo paused debe ser booleano" }, { status: 400 });
  }

  try {
    await setPyLoadPaused(body.paused);
    return NextResponse.json(await getPyLoadSnapshot());
  } catch (error) {
    return NextResponse.json(pyLoadUnavailable(error), { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const rawPid = request.nextUrl.searchParams.get("pid") ?? (await request.json().catch(() => null))?.pid;
  const pid = Number(rawPid);
  if (!Number.isInteger(pid) || pid <= 0) {
    return NextResponse.json({ error: "Se necesita un pid válido" }, { status: 400 });
  }

  try {
    await deletePyLoadPackage(pid);
    return NextResponse.json(await getPyLoadSnapshot());
  } catch (error) {
    return NextResponse.json(pyLoadUnavailable(error), { status: 503 });
  }
}
