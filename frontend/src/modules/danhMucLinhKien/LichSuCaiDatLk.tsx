// "Lịch sử chỉnh sửa" 1 linh kiện (2026-12-11, v1.618, migration 0141): ai bật / tắt cài đặt nào, lúc nào (Bật / tắt mã, LK đặc thù,
// Only sửa chữa, Không kiểm tra tồn kho, Cho phép giá 0, Cấm bán, Thuế VAT, nhóm, giá, phân loại, ghi chú). Backend ghi bằng trigger
// trg_linh_kien_log_cai_dat -> GET /settings/linh-kien/:ma/lich-su-cai-dat. Mặc định hiện 3 dòng mới nhất + "▾ Xem tất cả".
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionTitle } from "../../components/ui/SectionTitle";
import { api } from "../../api/client";
import { fmtDateTime, type LinhKienRow } from "../../types";
import { usePersonDirectory, formatPersonDisplay } from "../../lib/personDisplay";
import { t } from "../../i18n";

interface DongLichSu {
  id: number;
  ghi_chu: string | null;
  nguoi_thuc_hien: string | null;
  thoi_gian: string;
}

const SO_DONG_GON = 3;

export function LichSuCaiDatLk({ part }: { part: LinhKienRow }) {
  const personDir = usePersonDirectory();
  const [moRong, setMoRong] = useState(false);
  // Khoa query gom cac cot cai dat -> bat / tat xong (danh muc tai lai) thi lich su tu tai lai, khong can noi tung mutation.
  const p = part as LinhKienRow & Record<string, unknown>;
  const chuKy = [p.bat_tat, p.dac_thu, p.chi_sua_chua, p.khong_kiem_ton, p.cho_phep_gia_0, p.cam_ban, p.thue_vat, p.phan_loai_dac_thu, p.nhom_lk,
    p.gia_ban, p.gia_tri_cong_no, p.don_vi, p.ghi_chu].join("|");
  const { data, isLoading } = useQuery({
    queryKey: ["lk-lich-su-cai-dat", part.ma_linh_kien, chuKy],
    queryFn: () => api.get<{ log: DongLichSu[] }>(`/settings/linh-kien/${encodeURIComponent(part.ma_linh_kien)}/lich-su-cai-dat`),
  });
  const log = data?.log ?? [];
  const hien = moRong ? log : log.slice(0, SO_DONG_GON);

  return (
    <div>
      <SectionTitle>{t("Lịch sử chỉnh sửa")}</SectionTitle>
      {isLoading ? (
        <div className="text-xs text-[var(--ink-400)]">{t("Đang tải…")}</div>
      ) : log.length === 0 ? (
        <div className="text-xs text-[var(--ink-400)]">{t("Chưa có thay đổi nào được ghi lại.")}</div>
      ) : (
        <div className="rounded-xl bg-[var(--surface-100)] px-3 py-2 space-y-1.5">
          {hien.map((l) => (
            <div key={l.id} className="text-xs">
              <div className="text-[var(--ink-700)]">{l.ghi_chu}</div>
              <div className="text-[var(--ink-400)]">
                {l.nguoi_thuc_hien ? formatPersonDisplay(l.nguoi_thuc_hien, personDir) : t("Hệ thống")} · {fmtDateTime(l.thoi_gian)}
              </div>
            </div>
          ))}
          {log.length > SO_DONG_GON && (
            <button type="button" className="code-link text-xs" onClick={() => setMoRong((v) => !v)}>
              {moRong ? t("▴ Thu gọn") : t("▾ Xem tất cả ({n})", { n: String(log.length) })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
