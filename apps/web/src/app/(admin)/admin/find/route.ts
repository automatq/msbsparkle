import { NextResponse } from "next/server";
import { z } from "zod";
import { findAll } from "@/modules/admin/find";
import { ForbiddenError, getCtx, UnauthorizedError } from "@/modules/auth/session";

const body = z.object({ q: z.string().max(100) });

/**
 * What the admin bar's Find shows for what was typed. A POST, so what is typed (names, emails,
 * phone numbers) stays out of addresses and logs.
 */
export async function POST(req: Request) {
  let ctx;
  try {
    ctx = await getCtx("SUPER_ADMIN", "REGION_ADMIN");
  } catch (e) {
    if (e instanceof UnauthorizedError || e instanceof ForbiddenError)
      return NextResponse.json({ error: "signed-out" }, { status: 401 });
    throw e;
  }
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const groups = await findAll(ctx, parsed.data.q);
  return NextResponse.json({ groups }, { headers: { "cache-control": "no-store" } });
}
