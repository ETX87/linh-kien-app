import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../api/client";
import { Badge } from "../../components/ui/Badge";
import { Btn } from "../../components/ui/Btn";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { homNayVN } from "../../lib/ngayDuKien";
import { fmtDateTime } from "../../types";

// "Nguồn tồn kho" (v1.640, ma viec 3TTA-261213-219755) - app tu lay ton tu he 3T Ton Kho & Cong no thay viec Ke toan import file.
// Backend: lib/tonKho3t.ts + routes/ktvTonKho.ts GET/POST /nguon, POST /lay-ngay.
interface LanLay { trang_thai: string; luc: string; nap_luc?: string; so_dong?: number; loi?: string }
export interface NguonTonKhoInfo { api: boolean; co_khoa: boolean; moc_ton: string | null; lan_lay: LanLay | null }
interface LechSo { error?: string; ky_api?: string; ky_dang_dung?: string | null; lech?: { ma_hang: string; dang_dung: number; api: number }[] }

const KHOA_QUERY = ["ktv-ton-kho-nguon"];
export function useNguonTonKho(enabled: boolean) {
  return useQuery({ queryKey: KHOA_QUERY, queryFn: () => api.get<NguonTonKhoInfo>("/settings/ktv-ton-kho/nguon"), enabled });
}

// Ke toan nap file moi ngay lam viec; 60 gio = qua duoc Chu nhat (sang thu 7 -> chieu thu 2).
const GIO_COI_LA_CU = 60;
function soGioTu(luc: string | null): number {
  if (!luc) return Infinity;
  return (Date.now() - Date.parse(`${luc.replace(" ", "T")}+07:00`)) / 3600e3;
}

const loiCua = (e: unknown) => (e instanceof ApiError ? (e.detail ?? e.message) : e instanceof Error ? e.message : String(e));

export function NguonTonKho({ info, isAdmin }: { info: NguonTonKhoInfo; isAdmin: boolean }) {
  const qc = useQueryClient();
  const addToast = useToast();
  const [hoi, setHoi] = useState<"api" | "file" | null>(null);
  const [lech, setLech] = useState<LechSo | null>(null);
  const taiLai = () => {
    for (const k of ["ktv-ton-kho-nguon", "ktv-ton-kho", "ktv-ton-kho-meta", "ktv-ton-kho-ma-kho-chua-khop"]) void qc.invalidateQueries({ queryKey: [k] });
  };
  const layNgay = useMutation({
    mutationFn: () => api.post<LanLay>("/settings/ktv-ton-kho/lay-ngay"),
    onSuccess: (r) => {
      taiLai();
      addToast(
        r.trang_thai === "xong" ? `Đã lấy tồn kho mới: ${r.so_dong} dòng`
          : r.trang_thai === "khong_doi" ? "Hệ 3T chưa có file mới — tồn kho giữ nguyên"
            : r.trang_thai === "cu_hon" ? "Tồn đang dùng mới hơn bản ở hệ 3T — giữ nguyên"
              : `Chưa lấy được: ${r.loi ?? r.trang_thai}`,
      );
    },
    onError: (e) => addToast("Chưa lấy được: " + loiCua(e)),
  });
  const doi = useMutation({
    mutationFn: (nguon: "api" | "file") => api.post<{ so_dong?: number }>("/settings/ktv-ton-kho/nguon", { nguon }),
    onSuccess: (r, nguon) => {
      setHoi(null);
      taiLai();
      addToast(nguon === "api" ? `Đã chuyển: app tự lấy tồn kho (${r.so_dong} dòng). Đã báo Kế toán.` : "Đã quay về import file");
    },
    onError: (e) => {
      const body = e instanceof ApiError ? (e.body as LechSo | undefined) : undefined;
      if (e instanceof ApiError && e.status === 409 && body) { setHoi(null); setLech(body); }
      else addToast("Chưa chuyển được: " + loiCua(e));
    },
  });

  const coHomNay = !!info.moc_ton && info.moc_ton.slice(0, 10) === homNayVN();
  const cu = info.api && soGioTu(info.moc_ton) > GIO_COI_LA_CU;
  const loi = info.api && (info.lan_lay?.trang_thai === "loi" || info.lan_lay?.trang_thai === "chua_cau_hinh");
  return (
    <>
      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[var(--ink-500)]">
        <Badge tone={!info.api ? "gray" : loi || cu ? "amber" : "teal"}>{info.api ? "Tự lấy từ hệ 3T" : "Import file"}</Badge>
        {info.api ? (
          <span>
            Kế toán nạp file ở hệ 3T lúc <b>{info.moc_ton ? fmtDateTime(info.moc_ton) : "—"}</b>
            {info.lan_lay && <> · app kiểm tra lúc {fmtDateTime(info.lan_lay.luc)}</>} · {coHomNay ? "đã có bản hôm nay" : "chưa có bản hôm nay, tự thử lại mỗi 30 phút từ 8h"}
          </span>
        ) : (
          <span>Kế toán import file tồn kho MISA vào app này.</span>
        )}
        {loi && <span className="text-[var(--coral-600)]">⚠ Lần gần nhất không lấy được: {info.lan_lay?.loi}. Đang dùng tồn cũ.</span>}
        {cu && !loi && <span className="text-[var(--coral-600)]">⚠ Tồn kho đã cũ — kiểm tra Kế toán đã nạp file ở hệ 3T chưa.</span>}
        <span className="flex gap-2 sm:ml-auto">
          {info.api && <Btn size="sm" variant="ghost" disabled={layNgay.isPending} onClick={() => layNgay.mutate()}>{layNgay.isPending ? "Đang đồng bộ…" : "Đồng bộ ngay"}</Btn>}
          {isAdmin && (
            <Btn size="sm" variant="ghost" disabled={!info.api && !info.co_khoa} title={!info.api && !info.co_khoa ? "Chưa đặt khoá API tồn kho 3T" : undefined} onClick={() => setHoi(info.api ? "file" : "api")}>
              {info.api ? "Quay về import file" : "Chuyển sang tự lấy từ hệ 3T"}
            </Btn>
          )}
        </span>
      </div>

      <Modal open={hoi !== null} onClose={() => { if (!doi.isPending) setHoi(null); }} title={hoi === "file" ? "Quay về import file?" : "Chuyển sang tự lấy từ hệ 3T?"}>
        <div className="space-y-3 text-sm">
          {hoi === "file" ? (
            <p>App ngừng tự lấy tồn kho. Kế toán phải import file tồn kho vào app này hằng ngày như trước.</p>
          ) : (
            <ul className="list-disc pl-5 space-y-1">
              <li>App đối chiếu với tồn đang dùng trước. Cùng kỳ mà lệch số thì dừng, không đổi gì.</li>
              <li>Khớp thì ghi tồn mới, khoá nút import của Kế toán và gửi thông báo lý do cho Kế toán.</li>
              <li>Admin vẫn import file được khi hệ 3T hỏng.</li>
            </ul>
          )}
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" disabled={doi.isPending} onClick={() => setHoi(null)}>Huỷ</Btn>
            <Btn disabled={doi.isPending} onClick={() => hoi && doi.mutate(hoi)}>{doi.isPending ? "Đang làm…" : hoi === "file" ? "Quay về import file" : "Đối chiếu và chuyển"}</Btn>
          </div>
        </div>
      </Modal>

      <Modal open={lech !== null} onClose={() => setLech(null)} title="Chưa chuyển — cần kiểm tra số tồn">
        <div className="space-y-3 text-sm">
          {lech?.error === "API_CU_HON" ? (
            <p>Hệ 3T mới có tồn đến {lech.ky_api}, app đang dùng tồn đến {lech.ky_dang_dung}. Kế toán nạp file mới ở hệ 3T rồi chuyển lại.</p>
          ) : (
            <>
              <p>Cùng kỳ đến {lech?.ky_api} nhưng các mã sau lệch số (hiện tối đa 50 mã). Tồn kho đang dùng chưa thay đổi.</p>
              <div className="max-h-72 overflow-auto">
                <table className="tbl w-full">
                  <thead><tr className="tbl-head"><th className="px-3 py-2">Mã hàng</th><th className="px-3 py-2">App đang dùng</th><th className="px-3 py-2">Hệ 3T</th></tr></thead>
                  <tbody>
                    {lech?.lech?.map((r) => (
                      <tr key={r.ma_hang} className="border-b border-[var(--line)] last:border-0">
                        <td className="px-3 py-2 font-mono text-xs">{r.ma_hang}</td>
                        <td className="px-3 py-2">{r.dang_dung.toLocaleString("vi-VN")}</td>
                        <td className="px-3 py-2">{r.api.toLocaleString("vi-VN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <div className="flex justify-end"><Btn variant="ghost" onClick={() => setLech(null)}>Đóng</Btn></div>
        </div>
      </Modal>
    </>
  );
}
