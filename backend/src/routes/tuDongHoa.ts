import { Hono } from "hono";
import type { Env } from "../types";
import { verifySessionMiddleware } from "../middleware/session";
import { loadUser } from "../middleware/loadUser";
import { requireRole } from "../middleware/requireRole";
import { docCongTac, ghiCongTac, QUY_TAC, tuXuLyTicket, type CheDo, type QuyTac } from "../lib/tuDongHoa";

// TDH-048 - cong tac + nhat ky cac quy tac may tu lam (lib/tuDongHoa.ts).
const app = new Hono<{ Bindings: Env }>();
app.use("*", verifySessionMiddleware, loadUser);

// Man phieu xuat can biet co tu chuyen buoc sau khi luu ma khong.
app.get("/che-do", async (c) => c.json({ phieu: (await docCongTac(c.env.DB, "phieu")).che_do }));

app.get("/", requireRole("Admin"), async (c) => {
  const db = c.env.DB;
  const [dem, log] = await db.batch([
    db.prepare("SELECT quy_tac, che_do, ket_qua, count(*) AS n FROM tu_dong_hoa_log WHERE luc >= datetime('now', '+7 hours', '-7 days') GROUP BY 1, 2, 3"),
    db.prepare("SELECT * FROM tu_dong_hoa_log WHERE luc >= datetime('now', '+7 hours', '-7 days') ORDER BY id DESC LIMIT 500"),
  ]);
  const quy_tac = [];
  for (const q of QUY_TAC) quy_tac.push({ quy_tac: q, ...(await docCongTac(db, q)), dem: (dem.results as { quy_tac: string }[]).filter((d) => d.quy_tac === q) });
  return c.json({ quy_tac, log: log.results });
});

app.put("/:quyTac", requireRole("Admin"), async (c) => {
  const q = c.req.param("quyTac") as QuyTac;
  const b = await c.req.json<{ che_do?: CheDo; ly_do?: string }>().catch(() => ({}) as { che_do?: CheDo; ly_do?: string });
  if (!QUY_TAC.includes(q) || !b.che_do || !["tat", "thu", "bat"].includes(b.che_do)) return c.json({ error: "INVALID_BODY" }, 400);
  if (!b.ly_do?.trim()) return c.json({ error: "MISSING_GHI_CHU", message: "Nhập lý do đổi chế độ." }, 400);
  await ghiCongTac(c.env.DB, q, b.che_do, b.ly_do.trim(), c.get("user").email);
  if (q === "ticket" && b.che_do !== "tat") c.executionCtx.waitUntil(tuXuLyTicket(c.env).then(() => undefined));
  return c.json({ ok: true });
});

export default app;
