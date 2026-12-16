import type { Env } from "../types";
import { nowVN } from "./vnTime";
import { pushThieuHangBhToSuachua, thbGhiBuoc } from "./thieuHangBh";
import type { DongMuaHang } from "./muaHangClient";
import { baoNguoiTaoDon } from "./tuDongDuyet";

/**
 * DONG BO NGAY DU KIEN TU EO MUA HANG -> TICKET THIEU HANG (v1.568, 26/11/2026).
 * Bug bao: LK 3004022213 - Mua hang da nhap ngay du kien tren EO (3TDO-000847, 20/11) nhung ticket THB-000147 ben app nay van trong ngay toi
 * 26/11 (phai go tay lai). Truoc day ngay tren ticket CHI do Kho / Mua hang nhap tay; ket noi v1.543 chi HIEN khung "Mua hàng (EO)".
 * Chot (chu he thong, 26/11/2026): "EO ghi đè luôn" - EO la nguon chuan, ngay tren ticket dang mo luon theo EO (ke ca ngay Kho da nhap tay).
 *
 * Moi gio (cron index.ts): lay ticket DANG MO (THB: THB_MO; TLK: chua dong / chua ve / chua tu choi) -> 1 lan POST muahang /api/partner/theo-id
 * voi ids = ma ticket + ma don DDH cua TLK, po_lk = "3TDO-xxxx~MA_LK" tu o "Mã EO" cua ticket. Khop ticket <-> dong EO khi dong EO ghi ma ticket
 * (hoac ma don DDH cua TLK) o "ID CRM" / "ID đặt hàng", hoac PO ticket ghi + ma LK. Chi lay dong EO da ban hanh, chua ket thuc, co ngay du kien;
 * nhieu dong -> ngay SOM nhat. EO khong co ngay -> GIU nguyen ticket (khong xoa).
 * Khac ngay -> ghi de ngay (+ ma EO neu ticket chua ghi PO do), ghi dong_bo_ngay_eo_log; THB them 1 dong thieu_hang_bh_log (khong anh huong SLA)
 * va day sang app Sua chua bao hanh. TLK KHONG chen thieu_lk_log (trang thai = log moi nhat, SLA tinh theo gio log).
 *
 * CANH BAO "EO BAO DA VE" (v1.572, cung lan chay): moi dong EO khop ticket (bo dong "Đơn trên EO bị hủy") deu da ket thuc va tong SL ve > 0
 * -> ghi eo_ve_du = JSON {po, sl_ve, sl_dat, ngay_ve} len ticket (NULL khi khong con dung). FE hien nhan + chip loc "EO báo đã về" de Kho
 * kiem hang thuc te va bam "Hàng đã về" - KHONG tu doi trang thai ticket (keo theo duyet don / vao phieu / tien).
 */
const TLK_DONG = ["Da huy bo", "Da ket thuc", "Kho xac nhan hang da ve", "Kho tu choi sai TT", "Mua hang tu choi"];
const THB_MO_SQL = "('Cho kho xu ly','Kho da tiep nhan','Cho mua hang','Mua hang da dat')";
const NGUOI_HE_THONG = "Hệ thống (đồng bộ EO Mua hàng)";

interface Ticket {
  id: string; loai: "THB" | "TLK"; don: string | null; ma_lk: string; ma_eo: string | null; ngay: string | null; ve_du: string | null;
  tt?: string | null; nguoi_len?: string | null; eo_len?: string | null; nguoi_tao_don?: string | null; ten_lk?: string | null; sl?: number | null;
}

/** Moi dong EO khop (tru dong bi huy) da ket thuc + co hang ve -> JSON canh bao; nguoc lai null. */
function tinhVeDu(hop: DongMuaHang[]): string | null {
  const ds = hop.filter((r) => r.trang_thai_eo === "ISSUED" && r.trang_thai !== "Đơn trên EO bị hủy");
  if (!ds.length || !ds.every((r) => r.ket_thuc)) return null;
  const slVe = ds.reduce((a, r) => a + (Number(r.sl_ve) || 0), 0);
  if (slVe <= 0) return null;
  const po = [...new Set(ds.map((r) => r.ma_phe_duyet || r.eo_code))].join(", ");
  const ngay = ds.map((r) => String(r.ngay_ve_gan_nhat ?? "").slice(0, 10)).filter(Boolean).sort().pop() ?? null;
  return JSON.stringify({ po, sl_ve: slVe, sl_dat: ds.reduce((a, r) => a + (Number(r.sl_dat) || 0), 0), ngay_ve: ngay });
}

const poTrong = (s: string | null) => [...new Set((String(s ?? "").toUpperCase().match(/3TDO-\d+/g) ?? []))];

async function goiTheoId(env: Env, ids: string[], poLk: string[]): Promise<DongMuaHang[] | null> {
  if (!env.MUAHANG_SERVICE || !env.MUAHANG_DOC_API_KEY) return null;
  const res = await env.MUAHANG_SERVICE.fetch("https://muahang.dichvu3t.workers.dev/api/partner/theo-id", {
    method: "POST",
    headers: { "X-API-Key": env.MUAHANG_DOC_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ ids, po_lk: poLk }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`muahang POST theo-id ${res.status} ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { rows?: DongMuaHang[] }).rows ?? [];
}

export async function dongBoNgayEo(env: Env, chayThu = false) {
  const db = env.DB;
  const [{ results: thb }, { results: tlk }] = await Promise.all([
    db.prepare(`SELECT id, ma_lk, ma_eo_mua, ngay_du_kien, eo_ve_du, trang_thai, eo_len, eo_len_nguoi FROM thieu_hang_bh WHERE trang_thai IN ${THB_MO_SQL}`)
      .all<{ id: string; ma_lk: string; ma_eo_mua: string | null; ngay_du_kien: string | null; eo_ve_du: string | null; trang_thai: string; eo_len: string | null; eo_len_nguoi: string | null }>(),
    db.prepare(
      `SELECT * FROM (SELECT t.id, t.dat_don_hang_id, d.ma_lk, t.ma_eo_mua, t.ngay_du_kien_co_hang, t.eo_ve_du,
         d.nguoi_tao AS nguoi_tao_don, d.ten_lk_snapshot AS ten_lk, d.so_luong_de_xuat AS sl,
         (SELECT l.nguoi_xu_ly FROM thieu_lk_log l WHERE l.thieu_lk_id = t.id AND l.trang_thai = 'Mua hang da len EO' ORDER BY l.id DESC LIMIT 1) AS nguoi_len,
         (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = t.id ORDER BY l.id DESC LIMIT 1) AS tt
       FROM thieu_lk t JOIN dat_don_hang d ON d.id = t.dat_don_hang_id) x
       WHERE COALESCE(x.tt, '') NOT IN (SELECT value FROM json_each(?))`,
    ).bind(JSON.stringify(TLK_DONG))
      .all<{ id: string; dat_don_hang_id: string; ma_lk: string; ma_eo_mua: string | null; ngay_du_kien_co_hang: string | null; eo_ve_du: string | null;
        tt: string | null; nguoi_len: string | null; nguoi_tao_don: string; ten_lk: string; sl: number }>(),
  ]);
  const ds: Ticket[] = [
    ...thb.map((r) => ({ id: r.id, loai: "THB" as const, don: null, ma_lk: r.ma_lk, ma_eo: r.ma_eo_mua, ngay: r.ngay_du_kien, ve_du: r.eo_ve_du,
      // v1.629: THB "Cho mua hang" da "Tạo luôn PO" -> xu ly nhu TLK "Mua hang da len EO" (khoa theo eo_len).
      tt: r.trang_thai === "Cho mua hang" && r.eo_len ? "Mua hang da len EO" : r.trang_thai, nguoi_len: r.eo_len_nguoi, eo_len: r.eo_len })),
    ...tlk.map((r) => ({ id: r.id, loai: "TLK" as const, don: r.dat_don_hang_id, ma_lk: r.ma_lk, ma_eo: r.ma_eo_mua, ngay: r.ngay_du_kien_co_hang, ve_du: r.eo_ve_du,
      tt: r.tt, nguoi_len: r.nguoi_len, nguoi_tao_don: r.nguoi_tao_don, ten_lk: r.ten_lk, sl: r.sl })),
  ];
  const kq = { ticket: ds.length, khop: 0, sua: [] as { id: string; cu: string | null; moi: string; po: string | null }[], ve_du: [] as string[],
    da_dat: [] as { id: string; po: string }[], tra_lai: [] as string[] };
  const baoKtv: { email: string; noiDung: string; don: string }[] = [];
  if (!ds.length) return kq;
  const ids = [...new Set(ds.flatMap((t) => [t.id, ...(t.don ? [t.don] : [])]))];
  const poLk = [...new Set(ds.flatMap((t) => poTrong(t.ma_eo).map((po) => `${po}~${t.ma_lk.toUpperCase()}`)))];
  const rows = await goiTheoId(env, ids.slice(0, 1000), poLk.slice(0, 1000));
  if (!rows) return kq;
  const now = nowVN();
  const ghi: D1PreparedStatement[] = [];
  const thbDoi: string[] = [];
  for (const t of ds) {
    const khoa = new Set([t.id.toUpperCase(), ...(t.don ? [t.don.toUpperCase()] : []), ...poTrong(t.ma_eo).map((po) => `${po}~${t.ma_lk.toUpperCase()}`)]);
    const tatCa = rows.filter((r) => r.khop_theo.some((k) => khoa.has(k.toUpperCase())));
    // v1.627 (migration 0146): ticket "Mua hang da len EO" (dong nam trong PO Nhap MH-... tao qua API) -> PO ban hanh = tu ghi "Mua hang da dat"
    // + ma 3TDO (thay Mua hang bam tay). Uu tien dong cua dung PO MH da ghi tren ticket; PO / dong bi huy het -> tra ve "Cho mua hang" de Mua hang xu ly lai.
    // THB (v1.629): KHONG doi sang trang thai moi -> "Cho mua hang" -> "Mua hang da dat" qua thbGhiBuoc (CAS trang thai, ghi log) + bao app Doi tra.
    if (t.loai === "THB" && t.tt === "Mua hang da len EO" && t.nguoi_len && t.eo_len) {
      const cuaPo = tatCa.filter((r) => r.eo_code === t.eo_len);
      const ds2 = cuaPo.length ? cuaPo : tatCa;
      const bh = ds2.find((r) => r.trang_thai_eo === "ISSUED" && r.ma_phe_duyet && r.trang_thai !== "Đơn trên EO bị hủy");
      const huyHet = cuaPo.length > 0 && cuaPo.every((r) => r.trang_thai_eo === "CANCELLED" || r.trang_thai === "Đơn trên EO bị hủy");
      if (bh && !chayThu) {
        const po = bh.ma_phe_duyet!;
        if (await thbGhiBuoc(db, t.id, "Cho mua hang", "Mua hang da dat", t.nguoi_len,
          { ghi_chu: `Tự động: PO ${bh.eo_code} đã ban hành trên App EO Mua hàng`, ma_eo_mua: po })) {
          ghi.push(db.prepare("UPDATE eo_po_gui SET po_dong = 1 WHERE eo_code = ?").bind(bh.eo_code));
          t.ma_eo = po;
          kq.da_dat.push({ id: t.id, po });
          thbDoi.push(t.id);
        }
      } else if (huyHet && !chayThu) {
        ghi.push(db.prepare("UPDATE thieu_hang_bh SET eo_len = NULL, eo_len_nguoi = NULL, ma_eo_mua = NULL, ngay_cap_nhat = ? WHERE id = ? AND trang_thai = 'Cho mua hang'").bind(now, t.id));
        ghi.push(db.prepare("INSERT INTO thieu_hang_bh_log (thieu_hang_bh_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Cho mua hang', ?, ?, ?)")
          .bind(t.id, t.nguoi_len, now, `Tự động: dòng / PO ${t.eo_len} bị hủy trên App EO Mua hàng — Mua hàng xử lý lại`));
        ghi.push(db.prepare("UPDATE eo_po_gui SET po_dong = 1 WHERE eo_code = ?").bind(t.eo_len));
        kq.tra_lai.push(t.id);
        thbDoi.push(t.id);
      }
    }
    if (t.loai === "TLK" && t.tt === "Mua hang da len EO" && t.nguoi_len) {
      const cuaPo = tatCa.filter((r) => r.eo_code === t.ma_eo);
      const ds2 = cuaPo.length ? cuaPo : tatCa;
      const bh = ds2.find((r) => r.trang_thai_eo === "ISSUED" && r.ma_phe_duyet && r.trang_thai !== "Đơn trên EO bị hủy");
      const huyHet = cuaPo.length > 0 && cuaPo.every((r) => r.trang_thai_eo === "CANCELLED" || r.trang_thai === "Đơn trên EO bị hủy");
      const casSql = "INSERT INTO thieu_lk_log (thieu_lk_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) SELECT ?, ?, ?, ?, ? WHERE (SELECT trang_thai FROM thieu_lk_log WHERE thieu_lk_id = ? ORDER BY id DESC LIMIT 1) = 'Mua hang da len EO'";
      if (bh) {
        const po = bh.ma_phe_duyet!;
        ghi.push(db.prepare(casSql).bind(t.id, "Mua hang da dat", t.nguoi_len, now, `EO ${po} · Tự động: PO ${bh.eo_code} đã ban hành trên App EO Mua hàng`, t.id));
        ghi.push(db.prepare("UPDATE thieu_lk SET ma_eo_mua = ? WHERE id = ? AND (SELECT trang_thai FROM thieu_lk_log WHERE thieu_lk_id = ? ORDER BY id DESC LIMIT 1) = 'Mua hang da dat'").bind(po, t.id, t.id));
        ghi.push(db.prepare("UPDATE eo_po_gui SET po_dong = 1 WHERE eo_code = ?").bind(bh.eo_code));
        t.ma_eo = po;
        kq.da_dat.push({ id: t.id, po });
        if (t.nguoi_tao_don) baoKtv.push({ email: t.nguoi_tao_don, don: t.don!, noiDung: `Mua hàng đã đặt hàng cho đơn chờ hàng "${t.ten_lk} (x${t.sl})": EO ${po}` });
      } else if (huyHet) {
        ghi.push(db.prepare(casSql).bind(t.id, "Cho mua hang", t.nguoi_len, now, `Tự động: dòng / PO ${t.ma_eo} bị hủy trên App EO Mua hàng — Mua hàng xử lý lại`, t.id));
        ghi.push(db.prepare("UPDATE eo_po_gui SET po_dong = 1 WHERE eo_code = ?").bind(t.ma_eo));
        kq.tra_lai.push(t.id);
      }
    }
    const veDu = tinhVeDu(tatCa);
    if (veDu) kq.ve_du.push(t.id);
    if ((veDu ?? "") !== (t.ve_du ?? "")) {
      ghi.push(db.prepare(`UPDATE ${t.loai === "THB" ? "thieu_hang_bh" : "thieu_lk"} SET eo_ve_du = ? WHERE id = ?`).bind(veDu, t.id));
    }
    const hop = tatCa.filter((r) => r.trang_thai_eo === "ISSUED" && !r.ket_thuc && r.ngay_du_kien)
      .sort((a, b) => String(a.ngay_du_kien).localeCompare(String(b.ngay_du_kien)));
    if (!hop.length) continue;
    kq.khop++;
    const r = hop[0];
    const moi = String(r.ngay_du_kien).slice(0, 10);
    if ((t.ngay ?? "").slice(0, 10) === moi) continue;
    const po = r.ma_phe_duyet || null;
    const maEoMoi = po && !poTrong(t.ma_eo).includes(po.toUpperCase()) ? po : t.ma_eo;
    kq.sua.push({ id: t.id, cu: t.ngay, moi, po });
    if (t.loai === "THB") {
      ghi.push(db.prepare("UPDATE thieu_hang_bh SET ngay_du_kien = ?, ma_eo_mua = ?, ngay_cap_nhat = ? WHERE id = ?").bind(moi, maEoMoi, now, t.id));
      ghi.push(db.prepare(
        // 16/12/2026: dòng nhật ký chỉ ghi ngày → giữ trạng thái NHẬT KÝ gần nhất (vd "Mua hang da len EO") để không mở lại đồng hồ SLA Mua hàng.
        `INSERT INTO thieu_hang_bh_log (thieu_hang_bh_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
         SELECT b.id, COALESCE((SELECT l.trang_thai FROM thieu_hang_bh_log l WHERE l.thieu_hang_bh_id = b.id ORDER BY l.id DESC LIMIT 1), b.trang_thai), ?, ?, ?
           FROM thieu_hang_bh b WHERE b.id = ?`,
      ).bind(NGUOI_HE_THONG, now, `Dự kiến có hàng: ${moi} | Mã EO: ${po ?? ""} (tự động theo EO Mua hàng${t.ngay ? `, trước: ${t.ngay.slice(0, 10)}` : ""})`, t.id));
      thbDoi.push(t.id);
    } else {
      ghi.push(db.prepare("UPDATE thieu_lk SET ngay_du_kien_co_hang = ?, ma_eo_mua = ? WHERE id = ?").bind(moi, maEoMoi, t.id));
    }
    ghi.push(db.prepare(
      "INSERT INTO dong_bo_ngay_eo_log (ticket_id, loai, ngay_cu, ngay_moi, ma_eo_cu, ma_eo_moi, eo_item_id, khop_theo, luc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(t.id, t.loai, t.ngay, moi, t.ma_eo, maEoMoi, r.eo_item_id, r.khop_theo.join(","), now));
  }
  if (chayThu) return kq;
  for (let i = 0; i < ghi.length; i += 90) await db.batch(ghi.slice(i, i + 90));
  if (thbDoi.length) await pushThieuHangBhToSuachua(env, thbDoi);
  for (const b of baoKtv) await baoNguoiTaoDon(env, db, b.email, "cho_hang", b.noiDung, b.don).catch((e) => console.error("bao KTV EO da dat", e));
  return kq;
}
