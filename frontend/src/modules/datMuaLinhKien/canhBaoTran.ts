import { ApiError } from "../../api/client";
import { xacNhan } from "../../components/ui/XacNhan";
import { fmtVND } from "../../types";
import { t } from "../../i18n";

// SUA DON LAM KTV VUOT TRAN CONG NO (28/12/2026 - "Cảnh báo, vẫn cho lưu"): backend tra 409 VUOT_TRAN_CONG_NO kem { tran, sau, vuot } (lib/congNoDoiMa.ts) ->
// hoi, dong y thi gui lai voi xac_nhan_vuot_tran. Bam Hủy = khong luu gi (loi CHUA_LUU_VUOT_TRAN).
export async function luuHoiVuotTran<T>(gui: (them: { xac_nhan_vuot_tran?: true }) => Promise<T>): Promise<T> {
  try {
    return await gui({});
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== "VUOT_TRAN_CONG_NO") throw err;
    const v = err.body?.chi_tiet as { tran: number; sau: number; vuot: number };
    const dongY = await xacNhan(
      t("⚠ KTV sẽ vượt trần công nợ {a}. Công nợ sau khi sửa: {b}, trần: {c}. Đơn vẫn giữ nguyên bước và phiếu. Vẫn lưu?", { a: fmtVND(v.vuot), b: fmtVND(v.sau), c: fmtVND(v.tran) }),
      { nguyHiem: false, nutDongY: t("Vẫn lưu") },
    );
    if (!dongY) throw new ApiError(409, "CHUA_LUU_VUOT_TRAN");
    return gui({ xac_nhan_vuot_tran: true });
  }
}
