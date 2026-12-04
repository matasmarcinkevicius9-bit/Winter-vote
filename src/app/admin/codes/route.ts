import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const pretty = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

async function allCodes(unusedOnly: boolean) {
  const rows: { code: string; used: boolean; used_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from("codes").select("code,used,used_at").order("created_at").order("code").range(from, from + 999);
    if (unusedOnly) q = q.eq("used", false);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return new NextResponse("Not authorised", { status: 401 });

  const sp = req.nextUrl.searchParams;
  const origin = req.nextUrl.origin;

  if (sp.get("format") === "print") {
    const rows = await allCodes(true);
    const slips = rows
      .map(
        (r) => `<div class="slip"><div class="t">Under the Stars</div><div class="s">Sous les étoiles · Vote</div>
<div class="c">${pretty(r.code)}</div><div class="u">${origin.replace(/^https?:\/\//, "")}</div></div>`,
      )
      .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Invite code slips</title><style>
body{font-family:system-ui,sans-serif;margin:12px;color:#141027}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}
.slip{border:1px dashed #888;border-radius:8px;padding:10px;text-align:center;break-inside:avoid}
.t{font-weight:900;text-transform:uppercase;font-size:13px}.s{font-size:11px;color:#555}
.c{font-family:ui-monospace,monospace;font-size:22px;font-weight:700;letter-spacing:2px;margin:6px 0}.u{font-size:10px;color:#555}
@media print{.np{display:none}}</style></head><body>
<p class="np">${rows.length} unused codes. Use your browser's Share → Print to print or save as PDF. <a href="/admin">Back</a></p>
<div class="grid">${slips}</div></body></html>`;
    return new NextResponse(html, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const unusedOnly = sp.get("filter") !== "all";
  const rows = await allCodes(unusedOnly);
  const csv = ["code,used,used_at", ...rows.map((r) => `${pretty(r.code)},${r.used},${r.used_at ?? ""}`)].join("\n");
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="codes-${unusedOnly ? "unused" : "all"}.csv"`,
      "cache-control": "no-store",
    },
  });
}
