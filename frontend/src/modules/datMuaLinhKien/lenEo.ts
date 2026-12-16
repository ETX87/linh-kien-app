import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { xacNhan } from "../../components/ui/XacNhan";
import { t } from "../../i18n";
import { describeApiError, invalidatePipelineCounts } from "./helpers";

// v1.627 (migration 0146): Mua hang "Tạo luôn PO" (v1.628 doi ten tu "Đồng ý mua · Lên EO", nut con lai "Chỉ ghi nhận") - hanh dong GIA (khong phai trang thai gui len /log): goi POST
// /dat-mua-lk/thieu-lk/len-eo, backend lib/lenEoMuaHang.ts tu tao / gom PO Nhap ben App EO Mua hang, ticket -> "Mua hang da len EO".
export const LEN_EO = "Len EO";

export interface KetQuaLenEo {
  ket_qua: Record<string, string>;
  thong_diep: Record<string, string>;
  po: { nhom: string; eo_code: string; hanh_dong: string; so_dong: number }[];
}

export async function xacNhanLenEo(n: number): Promise<boolean> {
  return xacNhan(
    t("Tạo luôn PO cho {a} ticket? Hệ thống tự tạo / gom vào PO Nháp trên App EO Mua hàng (theo nhóm phân loại). Sau đó vào EO soát lại, chọn NCC nếu cần rồi bấm Gửi trình.", { a: n }),
  );
}

/** Mutation dung chung (danh sach, hang loat, Drawer). onXong nhan danh sach ticket loi de giu lai lua chon. */
export function useLenEoMutation(addToast: (msg: string) => void, onXong?: (loi: string[]) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => api.post<KetQuaLenEo>("/dat-mua-lk/thieu-lk/len-eo", { ids }),
    onSuccess: (res) => {
      const loi = Object.entries(res.ket_qua).filter(([, v]) => v !== "ok");
      const poTxt = res.po.map((p) => t("{a} ({b} dòng, {c})", {
        a: p.eo_code, b: p.so_dong, c: p.hanh_dong === "TAO_PO" ? t("PO Nháp mới") : t("gom vào PO Nháp"),
      })).join(", ");
      const loiTxt = loi.slice(0, 3).map(([id]) => `${id}: ${res.thong_diep[id] ?? res.ket_qua[id]}`).join(" · ");
      addToast(
        (poTxt ? t("Đã lên EO: {a}", { a: poTxt }) : "") +
        (loi.length ? `${poTxt ? " — " : ""}${t("{a} ticket chưa lên được", { a: loi.length })}: ${loiTxt}${loi.length > 3 ? "…" : ""}` : ""),
      );
      qc.invalidateQueries({ queryKey: ["dat-mua-lk-thieu-lk"] });
      qc.invalidateQueries({ queryKey: ["thieu-lk-detail"] });
      invalidatePipelineCounts(qc);
      onXong?.(loi.map(([id]) => id));
    },
    onError: (err) => addToast(t("Lỗi: ") + describeApiError(err)),
  });
}
