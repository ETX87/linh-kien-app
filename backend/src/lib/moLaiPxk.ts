// MO LAI PHIEU BI KE TOAN HUY (2026-12-10, v1.616 - chu he thong: "PTL-004168 bị hủy nhầm, giờ tôi muốn đẩy lại" -> "Làm nút này").
// Dao nguoc nhanh "Ke toan huy" kieu "khong_con_nhu_cau" (routes/phieuXuatKho.ts POST /:id/log): phieu ve DUNG buoc truoc khi huy
// ("Dang tao phieu" / "Cho ke toan"), cac don bi huy THEO phieu ve "TN da duyet", lay lai tien da hoan ve quy luc huy.
// - Chi mo duoc khi phieu con dong (huy kieu "loi" / phieu trong da tra don ve kha dung -> gom phieu moi, khong mo lai).
// - Moi don trong phieu phai con "Da huy" VOI log moi nhat la "Huỷ theo phiếu xuất kho <id>: ..." (don da bi day lai / doi -> chan).
// - TN / Ke toan trong 24h tu luc huy; Admin khong gioi han (giong "Đẩy lại ticket").
// - Tien: rut lai toi da so da hoan ("Hoàn tiền phiếu <id> đã hủy") trong so du quy hien co. Thieu (quy da tra phieu khac) -> phieu ve
//   "Dang tao phieu" + "Cho KTV chuyen" phan con thieu.
import { nowVN } from "./vnTime";
import { khoaQuy } from "./quyKhoa";
import { canBangPxk, lenhGhiQuy, soDuQuy } from "./quyKtv";
import { taiTinhPxkMoCuaKtv } from "./pxkRecalculate";

export const TIEN_TO_LOG_HUY_THEO_PXK = (pxkId: string) => `Huỷ theo phiếu xuất kho ${pxkId}:`;

export interface KiemTraMoLai {
  duoc: boolean;
  ma_loi?: string;
  ly_do?: string; // cau tieng Viet cho nguoi dung
  han?: string | null; // het han mo lai (TN / Ke toan), null = Admin / khong ap dung
  trang_thai_ve?: "Dang tao phieu" | "Cho ke toan";
  don_ids?: string[];
  tien_hoan?: number;
}

interface PxkMoLai {
  id: string;
  trang_thai_hien_tai: string;
  version: number;
  nguoi_nhan_hang: string | null;
  quy_kh: number | null;
  so_tien_can_chuyen: number | null;
  trang_thai_chuyen_tien: string | null;
  da_thanh_toan: number | null;
}

const tien = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

export async function kiemTraMoLaiPxk(db: D1Database, pxkId: string, laAdmin: boolean): Promise<KiemTraMoLai & { pxk?: PxkMoLai }> {
  const pxk = await db
    .prepare("SELECT id, trang_thai_hien_tai, version, nguoi_nhan_hang, quy_kh, so_tien_can_chuyen, trang_thai_chuyen_tien, da_thanh_toan FROM phieu_xuat_kho WHERE id = ?")
    .bind(pxkId)
    .first<PxkMoLai>();
  if (!pxk) return { duoc: false, ma_loi: "NOT_FOUND", ly_do: "Không tìm thấy phiếu" };
  if (pxk.trang_thai_hien_tai !== "Ke toan huy") return { duoc: false, ma_loi: "INVALID_STATE", ly_do: "Phiếu không ở trạng thái Kế toán hủy" };

  const huy = await db
    .prepare(
      `SELECT id, ngay_xu_ly, datetime(ngay_xu_ly, '+24 hours') AS han,
         CASE WHEN ngay_xu_ly >= datetime('now', '+7 hours', '-24 hours') THEN 1 ELSE 0 END AS con_han
       FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = ? AND trang_thai = 'Ke toan huy' ORDER BY id DESC LIMIT 1`,
    )
    .bind(pxkId)
    .first<{ id: number; ngay_xu_ly: string; han: string; con_han: number }>();
  if (!huy) return { duoc: false, ma_loi: "KHONG_RO_LUC_HUY", ly_do: "Không tìm thấy lịch sử hủy của phiếu" };
  const han = laAdmin ? null : huy.han;
  if (!laAdmin && !huy.con_han) {
    return { duoc: false, ma_loi: "QUA_HAN_MO_LAI", han, ly_do: "Đã quá 24 giờ từ lúc hủy — chỉ Admin mở lại được" };
  }

  const truoc = await db
    .prepare(
      `SELECT trang_thai FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = ? AND id < ? AND trang_thai IN ('Dang tao phieu', 'Cho ke toan')
       ORDER BY id DESC LIMIT 1`,
    )
    .bind(pxkId, huy.id)
    .first<{ trang_thai: "Dang tao phieu" | "Cho ke toan" }>();
  const trangThaiVe = truoc?.trang_thai ?? "Dang tao phieu";

  const tienTo = TIEN_TO_LOG_HUY_THEO_PXK(pxkId);
  const { results: don } = await db
    .prepare(
      `SELECT d.id, d.trang_thai_hien_tai,
         (SELECT l.ghi_chu FROM dat_don_hang_log l WHERE l.dat_don_hang_id = d.id ORDER BY l.id DESC LIMIT 1) AS ghi_chu_cuoi
       FROM phieu_xuat_kho_dong x JOIN dat_don_hang d ON d.id = x.dat_don_hang_id
       WHERE x.phieu_xuat_kho_id = ? ORDER BY d.id`,
    )
    .bind(pxkId)
    .all<{ id: string; trang_thai_hien_tai: string; ghi_chu_cuoi: string | null }>();
  if (don.length === 0) {
    return {
      duoc: false, ma_loi: "PHIEU_TRONG", han,
      ly_do: "Phiếu không còn đơn (hủy kiểu phiếu lỗi / phiếu trống) — các đơn đã về khả dụng, gom vào phiếu mới",
    };
  }
  const daDoi = don.filter((d) => d.trang_thai_hien_tai !== "Da huy" || !(d.ghi_chu_cuoi ?? "").startsWith(tienTo));
  if (daDoi.length > 0) {
    return {
      duoc: false, ma_loi: "DON_DA_DOI", han,
      ly_do: `Đơn đã được xử lý khác sau khi hủy phiếu: ${daDoi.map((d) => d.id).join(", ")}`,
    };
  }

  const hoan = await db
    .prepare(
      `SELECT COALESCE(SUM(so_tien), 0) AS t FROM quy_ktv_giao_dich
       WHERE phieu_xuat_kho_id = ? AND loai = 'hoan_phieu' AND ghi_chu = ? AND ngay_tao >= ?`,
    )
    .bind(pxkId, `Hoàn tiền phiếu ${pxkId} đã hủy`, huy.ngay_xu_ly)
    .first<{ t: number }>();

  return { duoc: true, han, trang_thai_ve: trangThaiVe, don_ids: don.map((d) => d.id), tien_hoan: Math.max(0, hoan?.t ?? 0), pxk };
}

export type KetQuaMoLai =
  | { ok: true; trang_thai: string; so_don: number; tien_lay_lai: number; tien_con_thieu: number }
  | { ok: false; error: string; message?: string; status: 404 | 409 };

export async function moLaiPxk(db: D1Database, pxkId: string, nguoi: string, ghiChu: string, laAdmin: boolean): Promise<KetQuaMoLai> {
  const kt = await kiemTraMoLaiPxk(db, pxkId, laAdmin);
  if (!kt.duoc || !kt.pxk) return { ok: false, error: kt.ma_loi ?? "INVALID_STATE", message: kt.ly_do, status: kt.ma_loi === "NOT_FOUND" ? 404 : 409 };
  const pxk = kt.pxk;
  const donIds = kt.don_ids!;
  const tienHoan = kt.tien_hoan ?? 0;
  const email = pxk.nguoi_nhan_hang ? khoaQuy(pxk.nguoi_nhan_hang, pxk.quy_kh) : null;
  const layLai = email && tienHoan > 0 ? Math.min(tienHoan, Math.max(0, await soDuQuy(db, email))) : 0;
  const conThieu = tienHoan - layLai;
  // Quy khong du lay lai -> phieu chua du tien: ve "Chờ mã HĐ" + cho KTV chuyen phan thieu (khong de "Chờ mã MISA" khi chua du tien).
  const thieuTien = conThieu > 0 && (pxk.so_tien_can_chuyen ?? 0) > 0;
  const trangThaiVe = thieuTien ? "Dang tao phieu" : kt.trang_thai_ve!;
  const now = nowVN();

  const ghiLog =
    `Mở lại phiếu bị Kế toán hủy: ${ghiChu}` +
    ` — ${donIds.length} đơn về "TN đã duyệt"` +
    (layLai > 0 ? `; lấy lại ${tien(layLai)} đã hoàn về quỹ lúc hủy` : "") +
    (conThieu > 0 ? `; quỹ còn thiếu ${tien(conThieu)} (đã dùng trả phiếu khác)${thieuTien ? " → chờ KTV chuyển phần thiếu" : ""}` : "");

  const lenh: D1PreparedStatement[] = [
    // CAS: phieu phai con dung version luc kiem tra - lech thi INSERT vi pham CHECK (x = 0) -> rollback ca batch.
    db.prepare("INSERT INTO quy_cas_guard (x) SELECT 1 WHERE (SELECT version FROM phieu_xuat_kho WHERE id = ?) IS NOT ?").bind(pxkId, pxk.version),
    db.prepare(
      `UPDATE phieu_xuat_kho SET trang_thai_hien_tai = ?, version = version + 1, da_thanh_toan = COALESCE(da_thanh_toan, 0) + ?
         ${thieuTien ? ", trang_thai_chuyen_tien = 'Cho KTV chuyen'" : ""}
       WHERE id = ? AND trang_thai_hien_tai = 'Ke toan huy'`,
    ).bind(trangThaiVe, layLai, pxkId),
    db.prepare(
      `UPDATE dat_don_hang SET trang_thai_hien_tai = 'TN da duyet', version = version + 1, updated_at = ?
       WHERE id IN (SELECT value FROM json_each(?)) AND trang_thai_hien_tai = 'Da huy'`,
    ).bind(now, JSON.stringify(donIds)),
    db.prepare(
      `INSERT INTO dat_don_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
       SELECT value, 'TN da duyet', ?, ?, ? FROM json_each(?)`,
    ).bind(nguoi, now, `Mở lại theo phiếu xuất kho ${pxkId}: ${ghiChu}`, JSON.stringify(donIds)),
    db.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
      .bind(pxkId, trangThaiVe, nguoi, now, ghiLog),
  ];
  if (layLai > 0 && email) {
    lenh.push(...lenhGhiQuy(db, {
      email, loai: "tra_phieu", soTien: -layLai, pxkId, nguoi, now,
      ghiChu: `Mở lại phiếu ${pxkId} — lấy lại tiền đã hoàn khi hủy`,
    }));
  }
  try {
    await db.batch(lenh);
  } catch {
    return { ok: false, error: "STATE_CHANGED", message: "Phiếu hoặc quỹ vừa thay đổi — tải lại rồi thử lại", status: 409 };
  }

  // Don quay lai phieu -> tong ngay / loai chiet khau cac phieu dang mo cua KTV doi (giong luc huy); roi can bang tien phieu voi quy.
  await taiTinhPxkMoCuaKtv(db, pxk.nguoi_nhan_hang, nguoi);
  await canBangPxk(db, pxkId, nguoi);
  return { ok: true, trang_thai: trangThaiVe, so_don: donIds.length, tien_lay_lai: layLai, tien_con_thieu: conThieu };
}
