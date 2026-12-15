import type { Env } from "../types";
import { khovanTamDung, buildWorkUrl } from "./khovanPushClient";
import { khuVucHieuLucSql, mienXuatHieuLucSql } from "./mienXuat";
import { docThb, type ThbRow } from "./thieuHangBh";

// ĐẨY THIẾU HÀNG SANG KHOVAN (14/12/2026, KE_HOACH_THONG_BAO_THIEU_HANG.md L0 — chốt chủ hệ thống: "đẩy là chính + kéo đối chiếu").
// Mỗi khi 1 ticket thiếu LK (TLK) / thiếu hàng bảo hành (THB) được tạo hoặc đổi trạng thái: ĐỌC trạng thái hiện tại trong DB rồi gửi
// POST {KHOVAN}/api/v1/thieu-hang. Gửi trạng thái đọc được (không gửi "bước vừa làm") → gọi thừa / lặp không hại; `doc_luc` = lúc đọc,
// khovan bỏ bản tin cũ hơn bản đang có (đến muộn / lộn thứ tự). Thay pushThieuLkToKhovan cũ (tạo "đơn hàng" thieu_lk bên khovan).
// Chạy nền (waitUntil) — lỗi chỉ ghi log, KHÔNG chặn người dùng app này. Bỏ sót → khovan kéo đối chiếu (GET /thieu-hang/cho-kho, Đợt 3).

/** TLK: trạng thái còn ở phần Kho / Mua hàng (khovan coi là "đang mở"). Đổi tập này phải đổi khovan (màn Thiếu hàng, Đợt 3). */
export const TLK_DANG_MO = ["Cho kho xu ly", "Kho da tiep nhan", "Kho da cap nhat", "Cho mua hang", "Mua hang da len EO", "Mua hang da dat"] as const;
/** THB: tương tự (lib/thieuHangBh.ts thbChuyenHopLe). */
export const THB_DANG_MO = ["Cho kho xu ly", "Kho da tiep nhan", "Cho mua hang", "Mua hang da dat"] as const;
/** NTH (KTV báo nhận thiếu, 15/12/2026): còn ở phần Kho = "Cho kho kiem tra" (sau đó là việc Kế toán / đã đóng). */
export const NTH_DANG_MO = ["Cho kho kiem tra"] as const;
const LY_DO_NTH: Record<string, string> = { thieu_sl: "Thiếu số lượng", khong_nhan: "Không nhận được hàng", sai_hong: "Sai mã / hàng hỏng", khac: "Khác" };

export interface BanTinThieuHang {
  loai: "TLK" | "THB" | "NTH";
  ma: string;
  ma_lk: string | null;
  ten_lk: string | null;
  so_luong: number | null;
  ktv_email: string | null;
  ktv_ten: string | null;
  khu_vuc_ma: string | null;
  mien: string | null;
  ma_su_co: string | null;
  ma_don_goc: string | null;
  trang_thai: string;
  dang_mo: boolean;
  ngay_du_kien: string | null;
  ma_eo: string | null;
  eo_ve_du: string | null;
  ly_do: string | null;
  ghi_chu: string | null;
  nguoi_xu_ly: string | null;
  work_url: string | null;
  ngay_tao_goc: string | null;
  cap_nhat_goc: string | null;
  doc_luc: string;
}

/** Câu SELECT 1 dòng TLK đủ thông tin cho khovan (dùng chung cho đẩy + API L1/L2). `where` dùng alias t (thieu_lk), d (dat_don_hang).
 *  BỎ TLK của linh kiện B2B (linh_kien.nhom_lk = 'b2b') — chốt chủ hệ thống 15/12/2026: "đơn thiếu linh kiện của linh kiện b2b không cần
 *  đẩy sang app kho vận". Lọc ở ĐÂY nên cả 3 đường đều bỏ: đẩy (baoKhovanThieuHang), kéo danh sách (/thieu-hang/cho-kho) và chi tiết
 *  (/thieu-hang/TLK/:id → 404) — phiếu B2B khovan đã có sẵn sẽ được lượt kéo đối chiếu đóng ("Khong con ben he goc"). LK không có trong
 *  danh mục / chưa phân nhóm vẫn đẩy như cũ. B2B vẫn xử lý bình thường trên app này (Kho nhóm B2B). */
export const SQL_TLK = (where: string) => `
  SELECT t.id, t.ly_do, t.ngay_tao, t.ngay_du_kien_co_hang, t.ma_eo_mua, t.eo_ve_du, t.dat_don_hang_id,
         d.ma_lk, d.ten_lk_snapshot, d.so_luong_de_xuat, d.nguoi_tao AS ktv_email, u.ten AS ktv_ten, ${khuVucHieuLucSql("d")} AS khu_vuc_ma, d.ma_yeu_cau_su_co,
         l.trang_thai, l.ngay_xu_ly AS cap_nhat_goc, l.nguoi_xu_ly, l.ghi_chu
    FROM thieu_lk t
    JOIN dat_don_hang d ON d.id = t.dat_don_hang_id
    LEFT JOIN users u ON u.email = d.nguoi_tao
    LEFT JOIN thieu_lk_log l ON l.id = (SELECT MAX(l2.id) FROM thieu_lk_log l2 WHERE l2.thieu_lk_id = t.id)
   WHERE (${where})
     AND COALESCE((SELECT lk_nhom.nhom_lk FROM linh_kien lk_nhom WHERE lk_nhom.ma_linh_kien = d.ma_lk), '') != 'b2b'`;

export type DongTlk = {
  id: string; ly_do: string | null; ngay_tao: string | null; ngay_du_kien_co_hang: string | null; ma_eo_mua: string | null; eo_ve_du: string | null;
  dat_don_hang_id: string; ma_lk: string | null; ten_lk_snapshot: string | null; so_luong_de_xuat: number | null; ktv_email: string | null;
  ktv_ten: string | null; khu_vuc_ma: string | null; ma_yeu_cau_su_co: string | null; trang_thai: string | null; cap_nhat_goc: string | null;
  nguoi_xu_ly: string | null; ghi_chu: string | null;
};

export function banTinTlk(env: Env, r: DongTlk, docLuc: string): BanTinThieuHang {
  const tt = r.trang_thai ?? "Cho kho xu ly";
  return {
    loai: "TLK", ma: r.id, ma_lk: r.ma_lk, ten_lk: r.ten_lk_snapshot, so_luong: r.so_luong_de_xuat, ktv_email: r.ktv_email, ktv_ten: r.ktv_ten,
    khu_vuc_ma: r.khu_vuc_ma, mien: null, ma_su_co: r.ma_yeu_cau_su_co, ma_don_goc: r.dat_don_hang_id, trang_thai: tt,
    dang_mo: (TLK_DANG_MO as readonly string[]).includes(tt), ngay_du_kien: r.ngay_du_kien_co_hang, ma_eo: r.ma_eo_mua, eo_ve_du: r.eo_ve_du,
    ly_do: r.ly_do, ghi_chu: r.ghi_chu, nguoi_xu_ly: r.nguoi_xu_ly, work_url: buildWorkUrl(env, r.id), ngay_tao_goc: r.ngay_tao,
    cap_nhat_goc: r.cap_nhat_goc, doc_luc: docLuc,
  };
}

export function banTinThb(env: Env, r: ThbRow, docLuc: string): BanTinThieuHang {
  return {
    loai: "THB", ma: r.id, ma_lk: r.ma_lk, ten_lk: r.ten_lk, so_luong: r.so_luong, ktv_email: r.ktv_email, ktv_ten: r.ktv_ten,
    khu_vuc_ma: null, mien: r.mien, ma_su_co: r.case_id, ma_don_goc: r.nguon_id, trang_thai: r.trang_thai,
    dang_mo: (THB_DANG_MO as readonly string[]).includes(r.trang_thai), ngay_du_kien: r.ngay_du_kien, ma_eo: r.ma_eo_mua, eo_ve_du: r.eo_ve_du ?? null,
    ly_do: r.ly_do, ghi_chu: r.ghi_chu_xu_ly ?? r.ghi_chu, nguoi_xu_ly: r.nguoi_xu_ly, work_url: buildWorkUrl(env, r.id),
    ngay_tao_goc: r.ngay_tao, cap_nhat_goc: r.ngay_cap_nhat, doc_luc: docLuc,
  };
}

/** Câu SELECT phiếu NTH (alias n = nhan_thieu, p = phieu_xuat_kho). Tóm tắt dòng thiếu: mã LK dòng đầu (+n), tổng SL thiếu. */
export const SQL_NTH = (where: string) => `
  SELECT n.id, n.phieu_xuat_kho_id, n.nguoi_nhan_hang, n.ly_do, n.ghi_chu, n.ngay_bao, n.trang_thai, n.phuong_an,
         u.ten AS ktv_ten, ${mienXuatHieuLucSql("p")} AS mien_pxk, ${khuVucHieuLucSql("p")} AS khu_vuc_ma,
         (SELECT d.ma_lk FROM nhan_thieu_dong nd JOIN dat_don_hang d ON d.id = nd.dat_don_hang_id WHERE nd.nhan_thieu_id = n.id ORDER BY nd.dat_don_hang_id LIMIT 1) AS ma_lk,
         (SELECT d.ten_lk_snapshot FROM nhan_thieu_dong nd JOIN dat_don_hang d ON d.id = nd.dat_don_hang_id WHERE nd.nhan_thieu_id = n.id ORDER BY nd.dat_don_hang_id LIMIT 1) AS ten_lk,
         (SELECT COUNT(*) FROM nhan_thieu_dong nd WHERE nd.nhan_thieu_id = n.id) AS so_dong,
         (SELECT SUM(nd.so_luong_xuat - COALESCE(nd.so_luong_xac_nhan, nd.so_luong_ktv_bao)) FROM nhan_thieu_dong nd WHERE nd.nhan_thieu_id = n.id) AS sl_thieu,
         l.ngay_xu_ly AS cap_nhat_goc, l.nguoi_xu_ly
    FROM nhan_thieu n
    JOIN phieu_xuat_kho p ON p.id = n.phieu_xuat_kho_id
    LEFT JOIN users u ON u.email = n.nguoi_nhan_hang
    LEFT JOIN nhan_thieu_log l ON l.id = (SELECT MAX(l2.id) FROM nhan_thieu_log l2 WHERE l2.nhan_thieu_id = n.id)
   WHERE ${where}`;
export type DongNth = {
  id: string; phieu_xuat_kho_id: string; nguoi_nhan_hang: string | null; ly_do: string; ghi_chu: string | null; ngay_bao: string; trang_thai: string;
  phuong_an: string | null; ktv_ten: string | null; mien_pxk: string | null; khu_vuc_ma: string | null; ma_lk: string | null; ten_lk: string | null;
  so_dong: number; sl_thieu: number | null; cap_nhat_goc: string | null; nguoi_xu_ly: string | null;
};
export function banTinNth(env: Env, r: DongNth, docLuc: string): BanTinThieuHang {
  return {
    loai: "NTH", ma: r.id, ma_lk: r.ma_lk ? `${r.ma_lk}${r.so_dong > 1 ? ` +${r.so_dong - 1}` : ""}` : null,
    ten_lk: r.ten_lk ? `${r.ten_lk}${r.so_dong > 1 ? ` (+${r.so_dong - 1} dòng)` : ""}` : null, so_luong: r.sl_thieu, ktv_email: r.nguoi_nhan_hang,
    ktv_ten: r.ktv_ten, khu_vuc_ma: r.khu_vuc_ma, mien: r.mien_pxk, ma_su_co: null, ma_don_goc: r.phieu_xuat_kho_id, trang_thai: r.trang_thai,
    dang_mo: (NTH_DANG_MO as readonly string[]).includes(r.trang_thai), ngay_du_kien: null, ma_eo: null, eo_ve_du: null,
    ly_do: LY_DO_NTH[r.ly_do] ?? r.ly_do, ghi_chu: r.ghi_chu, nguoi_xu_ly: r.nguoi_xu_ly, work_url: buildWorkUrl(env, r.phieu_xuat_kho_id),
    ngay_tao_goc: r.ngay_bao, cap_nhat_goc: r.cap_nhat_goc, doc_luc: docLuc,
  };
}

/** Đọc + đẩy trạng thái hiện tại của các ticket sang khovan. Không ném lỗi. */
export async function baoKhovanThieuHang(env: Env, ids: { tlk?: string[]; thb?: string[]; nth?: string[] }): Promise<void> {
  try {
    if (khovanTamDung(env) || !env.KHOVAN_SYNC_SERVICE || !env.KHOVAN_SYNC_API_KEY) return;
    const tlk = [...new Set((ids.tlk ?? []).filter(Boolean))];
    const thb = [...new Set((ids.thb ?? []).filter(Boolean))];
    const nth = [...new Set((ids.nth ?? []).filter(Boolean))];
    if (!tlk.length && !thb.length && !nth.length) return;
    const docLuc = new Date().toISOString();
    const items: BanTinThieuHang[] = [];
    if (tlk.length) {
      const { results } = await env.DB.prepare(SQL_TLK("t.id IN (SELECT value FROM json_each(?))")).bind(JSON.stringify(tlk)).all<DongTlk>();
      items.push(...results.map((r) => banTinTlk(env, r, docLuc)));
    }
    if (thb.length) items.push(...(await docThb(env.DB, thb)).map((r) => banTinThb(env, r, docLuc)));
    if (nth.length) {
      const { results } = await env.DB.prepare(SQL_NTH("n.id IN (SELECT value FROM json_each(?))")).bind(JSON.stringify(nth)).all<DongNth>();
      items.push(...results.map((r) => banTinNth(env, r, docLuc)));
    }
    for (let i = 0; i < items.length; i += 200) {
      const res = await env.KHOVAN_SYNC_SERVICE.fetch(`${env.KHOVAN_SYNC_BASE_URL.replace(/\/$/, "")}/api/v1/thieu-hang`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": env.KHOVAN_SYNC_API_KEY },
        body: JSON.stringify({ items: items.slice(i, i + 200) }),
      });
      if (!res.ok) console.error("[khovanThieuHang] khovan trả", res.status, (await res.text().catch(() => "")).slice(0, 200));
    }
  } catch (err) {
    console.error("[khovanThieuHang] lỗi", err instanceof Error ? err.message : err);
  }
}
