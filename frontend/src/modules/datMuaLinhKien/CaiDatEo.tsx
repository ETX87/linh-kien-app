import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { Btn } from "../../components/ui/Btn";
import { useToast } from "../../components/ui/Toast";
import { Badge } from "../../components/ui/Badge";
import { describeApiError } from "./helpers";

// v1.627 (migration 0146): Cai dat > "Kết nối EO Mua hàng" - quy doi ticket thieu hang -> dong EO khi Mua hang bam "Đồng ý mua · Lên EO"
// (backend lib/lenEoMuaHang.ts, app_settings 'eo_tao_po'). Doc: Mua hang + Admin; luu: Admin.
interface NhomEo { ten: string; nhan_hang: string[]; nhom_lk: string[]; supplier: string; loai_hinh: string; nguoi_duyet: string; mac_dinh?: boolean }
interface CauHinhEo { bat: boolean; phong_ban: string; kho_mb: string; kho_mn: string; nguoi_duyet: string; nhom: NhomEo[] }

// O ma nhan hang / nhom LK: go tu do, tach ma khi roi o (onBlur) - tach ngay khi go se nuot dau phay.
// Danh muc loai hinh PO ben App EO Mua hang (settings_eo_category, 12/2026) - goi y nhap, EO van kiem lai.
const LOAI_HINH_GOI_Y = [
  "PO.D101.KRF & Livotec nước", "PO.D102.Khác", "PO.D103.Khác", "PO.D201.All", "PO.D202.All", "PO.D301.KRF & Livotec nước",
  "PO.D302.Khác", "PO.D401.All", "PO.D402.All", "PO.D501.All", "PO.D502.All", "PO.D601.All", "PO.D602.All", "PO.D701.All",
];
const oNhap = "focus-ring w-full border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-sm";
const tach = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);

export function CaiDatEoTab() {
  const qc = useQueryClient();
  const addToast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ["eo-cau-hinh"],
    queryFn: () => api.get<{ cau_hinh: CauHinhEo; da_ket_noi: boolean }>("/dat-mua-lk/eo-cau-hinh"),
  });
  const [form, setForm] = useState<CauHinhEo | null>(null);
  const cur = form ?? data?.cau_hinh ?? null;
  const save = useMutation({
    mutationFn: (v: CauHinhEo) => api.put("/dat-mua-lk/eo-cau-hinh", v),
    onSuccess: async () => {
      addToast("Đã lưu cấu hình kết nối EO");
      await qc.invalidateQueries({ queryKey: ["eo-cau-hinh"] });
      setForm(null);
    },
    onError: (e) => addToast("Không lưu được: " + describeApiError(e)),
  });
  if (isLoading || !cur) return <div className="text-sm text-[var(--ink-400)]">Đang tải…</div>;
  const sua = (p: Partial<CauHinhEo>) => setForm({ ...cur, ...p });
  const suaNhom = (i: number, p: Partial<NhomEo>) => sua({ nhom: cur.nhom.map((n, j) => (j === i ? { ...n, ...p } : p.mac_dinh ? { ...n, mac_dinh: false } : n)) });

  return (
    <div className="space-y-4">
      <div className="border border-[var(--line)] rounded-xl bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="font-semibold text-sm">Kết nối App EO Mua hàng</div>
          {data?.da_ket_noi ? <Badge tone="teal">Đã có khoá kết nối</Badge> : <Badge tone="coral">Chưa cài khoá kết nối</Badge>}
        </div>
        <div className="text-xs text-[var(--ink-500)] max-w-3xl">
          Mua hàng bấm <b>"Tạo luôn PO"</b> trên ticket "Chờ mua hàng" (nút <b>"Chỉ ghi nhận"</b> = tự đặt trên EO, nhập tay mã EO) → hệ thống tự tạo PO Nháp (hoặc gom vào PO Nháp đang mở của
          cùng người + cùng loại hình PO) trên App EO Mua hàng, mỗi ticket 1 dòng (lý do "Phát sinh", ID CRM = mã case / mã ticket, ID đặt hàng = mã đơn DDH).
          Mua hàng vào EO soát lại rồi bấm Gửi trình; PO ban hành thì ticket tự chuyển "Mua hàng đã đặt" kèm mã 3TDO.
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={cur.bat} onChange={(e) => sua({ bat: e.target.checked })} />
          Bật tự tạo EO (tắt = Mua hàng chỉ nhập tay mã EO như cũ)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
          <label className="text-xs space-y-1">
            <div className="text-[var(--ink-500)]">Kho nhận — khu vực Miền Bắc (mã có "MB")</div>
            <input value={cur.kho_mb} onChange={(e) => sua({ kho_mb: e.target.value })} className={oNhap} />
          </label>
          <label className="text-xs space-y-1">
            <div className="text-[var(--ink-500)]">Kho nhận — khu vực Miền Nam (mã có "MN")</div>
            <input value={cur.kho_mn} onChange={(e) => sua({ kho_mn: e.target.value })} className={oNhap} />
          </label>
          <label className="text-xs space-y-1">
            <div className="text-[var(--ink-500)]">Phòng ban đề xuất (PO)</div>
            <input value={cur.phong_ban} onChange={(e) => sua({ phong_ban: e.target.value })} className={oNhap} />
          </label>
          <label className="text-xs space-y-1">
            <div className="text-[var(--ink-500)]">Người duyệt mua mặc định (Gmail trong App EO) *</div>
            <input value={cur.nguoi_duyet} onChange={(e) => sua({ nguoi_duyet: e.target.value })} className={oNhap} placeholder="email@gmail.com" />
          </label>
        </div>
      </div>

      <div className="border border-[var(--line)] rounded-xl bg-[var(--surface)] p-4">
        <div className="font-semibold text-sm mb-1">Nhóm phân loại (các nhóm cùng loại hình PO gom chung 1 PO Nháp)</div>
        <div className="text-xs text-[var(--ink-500)] mb-3">
          LK khớp nhóm theo <b>mã nhãn hàng</b> (danh mục chưa khai thì lấy đầu mã LK, vd A041-415 → A041) trước, rồi <b>nhóm LK</b>, không khớp thì vào nhóm <b>Mặc định</b>.
          Nhóm quyết định NCC của từng dòng + loại hình PO; mọi ticket cùng người bấm + cùng loại hình PO vào chung 1 PO Nháp (NCC khác nhau vẫn chung PO).
          NCC và loại hình phải đúng danh mục App EO. Người duyệt để trống = dùng người duyệt mặc định.
        </div>
        <datalist id="eo-loai-hinh">{LOAI_HINH_GOI_Y.map((x) => <option key={x} value={x} />)}</datalist>
        <div className="overflow-x-auto">
          <table className="tbl text-sm">
            <thead>
              <tr>
                <th>Tên nhóm</th><th>Mã nhãn hàng</th><th>Nhóm LK</th><th>NCC</th><th>Loại hình PO</th><th>Người duyệt</th><th>Mặc định</th><th />
              </tr>
            </thead>
            <tbody>
              {cur.nhom.map((n, i) => (
                <tr key={i}>
                  <td><input value={n.ten} onChange={(e) => suaNhom(i, { ten: e.target.value })} className={oNhap} style={{ minWidth: 120 }} /></td>
                  <td><input key={`nh-${i}-${n.nhan_hang.join()}`} defaultValue={n.nhan_hang.join(", ")} onBlur={(e) => suaNhom(i, { nhan_hang: tach(e.target.value) })} className={oNhap} style={{ minWidth: 110 }} placeholder="A059, …" /></td>
                  <td><input key={`nl-${i}-${n.nhom_lk.join()}`} defaultValue={n.nhom_lk.join(", ")} onBlur={(e) => suaNhom(i, { nhom_lk: tach(e.target.value) })} className={oNhap} style={{ minWidth: 90 }} placeholder="karofi / b2b" /></td>
                  <td><input value={n.supplier} onChange={(e) => suaNhom(i, { supplier: e.target.value })} className={oNhap} style={{ minWidth: 100 }} /></td>
                  <td><input list="eo-loai-hinh" value={n.loai_hinh} onChange={(e) => suaNhom(i, { loai_hinh: e.target.value })} className={oNhap} style={{ minWidth: 200 }} /></td>
                  <td><input value={n.nguoi_duyet} onChange={(e) => suaNhom(i, { nguoi_duyet: e.target.value })} className={oNhap} style={{ minWidth: 180 }} placeholder="(mặc định)" /></td>
                  <td className="text-center"><input type="radio" checked={!!n.mac_dinh} onChange={() => suaNhom(i, { mac_dinh: true })} /></td>
                  <td><Btn size="sm" variant="ghost" onClick={() => sua({ nhom: cur.nhom.filter((_, j) => j !== i) })}>Xoá</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Btn size="sm" variant="ghost" className="mt-2"
          onClick={() => sua({ nhom: [...cur.nhom, { ten: "", nhan_hang: [], nhom_lk: [], supplier: "", loai_hinh: "PO.D102.Khác", nguoi_duyet: "" }] })}>
          + Thêm nhóm
        </Btn>
      </div>
      {form && (
        <div className="flex justify-end gap-2">
          <Btn size="sm" variant="ghost" onClick={() => setForm(null)}>Huỷ</Btn>
          <Btn size="sm" onClick={() => save.mutate(form)} disabled={save.isPending} loading={save.isPending}>Lưu</Btn>
        </div>
      )}
    </div>
  );
}
