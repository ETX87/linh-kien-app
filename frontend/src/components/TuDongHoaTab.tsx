// TDH-048: Cai dat > Tu dong hoa - cong tac Tat / Chay thu / Bat + nhat ky 7 ngay (backend routes/tuDongHoa.ts).
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { t } from "../i18n";
import { fmtDateTime } from "../types";
import { Btn } from "./ui/Btn";
import { useToast } from "./ui/Toast";

type CheDo = "tat" | "thu" | "bat";
interface QuyTac { quy_tac: "phieu" | "ticket"; che_do: CheDo; ly_do: string | null; nguoi: string | null; luc: string | null; dem: { che_do: CheDo; ket_qua: string; n: number }[] }
interface DongLog { id: number; quy_tac: "phieu" | "ticket"; doi_tuong: string; che_do: CheDo; ket_qua: "lam" | "de_nguoi"; noi_dung: string; luc: string }

export function TuDongHoaTab() {
  const addToast = useToast();
  const qc = useQueryClient();
  const NHAN: Record<CheDo, string> = { tat: t("Tắt"), thu: t("Chạy thử"), bat: t("Bật") };
  const TEN = {
    phieu: { ten: t("Lưu mã là phiếu tự đi tiếp"), moTa: t("Lưu mã đơn hàng thì tự gửi Kế toán; nút Lưu và chốt ở ô mã MISA") },
    ticket: { ten: t("Tự xử lý ticket thiếu hàng"), moTa: t("Máy tiếp nhận ticket mới; hết hàng cả 2 miền thì chuyển Mua hàng") },
  };
  const { data, isLoading } = useQuery({ queryKey: ["tu-dong-hoa"], queryFn: () => api.get<{ quy_tac: QuyTac[]; log: DongLog[] }>("/tu-dong-hoa") });
  const [doi, setDoi] = useState<{ q: "phieu" | "ticket"; c: CheDo } | null>(null);
  const [lyDo, setLyDo] = useState("");
  const [tim, setTim] = useState("");
  const luu = useMutation({
    mutationFn: () => api.put(`/tu-dong-hoa/${doi!.q}`, { che_do: doi!.c, ly_do: lyDo }),
    onSuccess: () => { addToast(t("Đã đổi chế độ")); setDoi(null); setLyDo(""); void qc.invalidateQueries({ queryKey: ["tu-dong-hoa"] }); void qc.invalidateQueries({ queryKey: ["tdh-che-do"] }); },
    onError: (e) => addToast(t("Lỗi: ") + (e instanceof ApiError ? e.message : String(e))),
  });
  if (isLoading || !data) return <div className="text-sm text-[var(--ink-500)]">{t("Đang tải…")}</div>;
  const log = data.log.filter((r) => !tim.trim() || `${r.doi_tuong} ${r.noi_dung}`.toLowerCase().includes(tim.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      {data.quy_tac.map((r) => {
        const dem = (k: string) => r.dem.filter((d) => d.ket_qua === k && d.che_do === r.che_do).reduce((s, d) => s + d.n, 0);
        return (
          <div key={r.quy_tac} className="border border-[var(--line)] rounded-lg p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 text-sm">
                <b>{TEN[r.quy_tac].ten}</b>
                <div className="text-xs text-[var(--ink-500)]">{TEN[r.quy_tac].moTa}</div>
                <div className="text-xs text-[var(--ink-500)]">{t("7 ngày: máy làm {a} · để người {b}", { a: dem("lam"), b: dem("de_nguoi") })}{r.luc ? ` · ${r.nguoi ?? ""} · ${fmtDateTime(r.luc)} · ${r.ly_do ?? ""}` : ""}</div>
              </div>
              <div className="flex gap-1">
                {(["tat", "thu", "bat"] as CheDo[]).map((c) => (
                  <Btn key={c} size="sm" variant={r.che_do === c ? "primary" : "ghost"} onClick={() => { if (r.che_do === c) return; setDoi({ q: r.quy_tac, c }); setLyDo(""); }}>{NHAN[c]}</Btn>
                ))}
              </div>
            </div>
            {doi?.q === r.quy_tac && (
              <div className="mt-2 flex flex-wrap gap-2">
                <input value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder={t("Lý do đổi chế độ (bắt buộc)")} className="focus-ring flex-1 border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-sm" />
                <Btn size="sm" disabled={!lyDo.trim() || luu.isPending} onClick={() => luu.mutate()}>{t("Đổi sang {a}", { a: NHAN[doi.c] })}</Btn>
                <Btn size="sm" variant="ghost" onClick={() => setDoi(null)}>{t("Hủy")}</Btn>
              </div>
            )}
          </div>
        );
      })}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <b className="text-sm">{t("Nhật ký 7 ngày")} ({log.length})</b>
          <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder={t("Tìm mã phiếu, ticket")} className="focus-ring border border-[var(--line)] rounded-lg px-2.5 py-1 text-sm" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-[var(--ink-500)]"><th className="p-2">{t("Mã")}</th><th className="p-2">{t("Kết quả")}</th><th className="p-2">{t("Căn cứ")}</th><th className="p-2">{t("Chế độ")}</th><th className="p-2">{t("Lúc")}</th></tr></thead>
            <tbody>
              {log.slice(0, 200).map((r) => (
                <tr key={r.id} className="border-t border-[var(--line)]"><td className="p-2 whitespace-nowrap">{r.doi_tuong}</td><td className="p-2 whitespace-nowrap">{r.ket_qua === "lam" ? t("Máy làm") : t("Để người xử lý")}</td><td className="p-2 min-w-[220px]">{r.noi_dung}</td><td className="p-2 whitespace-nowrap">{NHAN[r.che_do]}</td><td className="p-2 whitespace-nowrap">{fmtDateTime(r.luc)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
