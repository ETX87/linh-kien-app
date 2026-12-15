import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { Tabs } from "../components/ui/Tabs";
import { Btn } from "../components/ui/Btn";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";
import { PaginatedTable, type Column } from "../components/ui/PaginatedTable";
import { useLocClient, type CotLoc } from "../lib/useLocClient";
import { describeApiError } from "./datMuaLinhKien/helpers";

/**
 * "Chờ giám sát xác nhận máy từ kho" (15/12/2026, migration 0144 — chủ hệ thống, phiên khovan: "thêm 1 luồng 'GS khu vực xác nhận' => thông tin
 * tương tự bàn giao KTV SCVP. => đẩy sang app linh kiện thêm menu 'Chờ giám sát xác nhận máy từ kho' => thêm SLA 8h + cảnh báo như các logic khác").
 * Kho nhận máy trên khovan, chọn phương án "GS khu vực xác nhận" → phiếu sang đây. GS chính / GS phụ khu vực (hoặc GS Kho giao đích danh) + Admin
 * Xác nhận / Từ chối (lý do bắt buộc) → kết quả tự về khovan. Quá 8 giờ làm việc → "Quá hạn & vi phạm" (bộ phận Giám sát, bước gs_xac_nhan_may).
 */
interface Phieu {
  id: string; ma_phieu: string; trang_thai: string; nhan_tt: string; khu_vuc_ma: string | null; khu_vuc_ten: string | null; email_gs: string | null; gs_ten: string | null;
  ktv_ma: string | null; nguoi_gui: string | null; loai_doi_tuong: string | null; hang: string | null; tinh_trang: string | null; nhan_hang: string | null;
  so_thung: number | null; dvvc: string | null; ma_van_chuyen: string | null; ma_yeu_cau: string | null; ghi_chu: string | null; mien: string | null;
  kho_nguoi_nhan: string | null; kho_nhan_luc: string | null; nguoi_xu_ly: string | null; nguoi_xu_ly_ten: string | null; xu_ly_luc: string | null;
  ly_do: string | null; tao_luc: string; han: string; qua_han: boolean;
}
interface Log { id: number; trang_thai: string; nguoi: string | null; nguoi_ten: string | null; ghi_chu: string | null; luc: string }

const TONE: Record<string, BadgeTone> = { "Cho GS xac nhan": "amber", "GS da xac nhan": "teal", "GS tu choi": "coral", "Da huy": "gray" };
const HANG: Record<string, string> = { may: "Máy", linh_kien: "Linh kiện" };
const TINH_TRANG: Record<string, string> = { cu: "Cũ", moi: "Mới", xac: "Xác" };
const DOI_TUONG: Record<string, string> = { ktv: "KTV", doi_tac: "Đối tác", khach_le: "Khách lẻ" };

/** "YYYY-MM-DD HH:MM:SS" (giờ VN) → "dd/mm HH:MM" (cắt chuỗi, không qua Date). */
const ngayGio = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}` : "—");
/** ISO (khovan) → "dd/mm HH:MM" giờ VN. */
const ngayGioIso = (s: string | null | undefined) => (s ? ngayGio(new Date(Date.parse(s) + 7 * 3600_000).toISOString().replace("T", " ")) : "—");
/** Hạn tính theo GIỜ LÀM VIỆC (server) — không đếm ngược theo giờ thực để khỏi lệch với "Quá hạn & vi phạm"; chỉ báo còn hạn / quá hạn. */
function conLai(han: string): string {
  return Date.parse(han.replace(" ", "T") + "+07:00") >= Date.now() ? "trong hạn" : "QUÁ HẠN";
}

export function GsXacNhanMayModule({ moMa }: { moMa?: { ma: string; nonce: number } | null }) {
  const [tab, setTab] = useState<"cho" | "xong" | "all">("cho");
  const [page, setPage] = useState(1);
  const [chon, setChon] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["gs-may"], queryFn: () => api.get<{ phieu: Phieu[]; sla_gio: number }>("/gs-xac-nhan-may"), refetchInterval: 60_000 });
  useEffect(() => { if (moMa?.ma) setChon(moMa.ma); }, [moMa?.nonce, moMa?.ma]);

  const tatCa = q.data?.phieu ?? [];
  const theoTab = useMemo(() => tatCa.filter((r) => (tab === "cho" ? r.trang_thai === "Cho GS xac nhan" : tab === "xong" ? r.trang_thai !== "Cho GS xac nhan" : true)), [tatCa, tab]);
  const cots = useMemo<CotLoc<Phieu>[]>(() => [
    { k: "ma", l: "Mã phiếu", v: (r) => r.ma_phieu },
    { k: "tt", l: "Trạng thái", v: (r) => r.nhan_tt },
    { k: "sla", l: "SLA", v: (r) => (r.qua_han ? "Quá hạn" : "Trong hạn") },
    { k: "gui", l: "Người gửi", v: (r) => r.nguoi_gui ?? "" },
    { k: "kv", l: "Khu vực", v: (r) => r.khu_vuc_ten ?? r.khu_vuc_ma ?? "" },
    { k: "gs", l: "GS được giao", v: (r) => r.gs_ten ?? r.email_gs ?? "" },
    { k: "hang", l: "Hàng", v: (r) => `${HANG[r.hang ?? ""] ?? ""} ${TINH_TRANG[r.tinh_trang ?? ""] ?? ""}`.trim() },
    { k: "nhan", l: "Nhãn hàng", v: (r) => r.nhan_hang ?? "" },
    { k: "thung", l: "Số thùng", v: (r) => r.so_thung ?? 0, so: true },
    { k: "kho", l: "Kho nhận", v: (r) => r.kho_nguoi_nhan ?? "" },
    { k: "ngay", l: "Ngày gửi GS", v: (r) => r.tao_luc },
  ], []);
  const loc = useLocClient(theoTab, cots, () => setPage(1));
  const PAGE = 50;
  const trang = loc.dong.slice((page - 1) * PAGE, page * PAGE);
  const soCho = tatCa.filter((r) => r.trang_thai === "Cho GS xac nhan").length;
  const soQua = tatCa.filter((r) => r.trang_thai === "Cho GS xac nhan" && r.qua_han).length;

  const columns: Column<Phieu>[] = [
    { key: "ma", header: "Mã phiếu", filter: loc.nut("ma"), mobile: "title", render: (r) => <b className="tabular">{r.ma_phieu}</b> },
    { key: "tt", header: "Trạng thái", filter: loc.nut("tt"), mobile: "badge", render: (r) => <Badge tone={TONE[r.trang_thai] ?? "gray"}>{r.nhan_tt}</Badge> },
    { key: "sla", header: `Hạn ${q.data?.sla_gio ?? 8}h làm việc`, filter: loc.nut("sla"), mobile: "meta", render: (r) => r.trang_thai === "Cho GS xac nhan"
      ? <span className={r.qua_han ? "text-[var(--color-danger)] font-semibold" : "text-[var(--color-warning)]"}>{ngayGio(r.han)} · {conLai(r.han)}</span>
      : <span className={r.qua_han ? "text-[var(--color-danger)]" : ""}>{r.qua_han ? "Trễ hạn" : "Đúng hạn"}</span> },
    { key: "gui", header: "Người gửi", filter: loc.nut("gui"), mobile: "sub", render: (r) => <>{r.nguoi_gui ?? "—"}{r.loai_doi_tuong && <span className="text-[var(--color-text-secondary)]"> · {DOI_TUONG[r.loai_doi_tuong] ?? r.loai_doi_tuong}</span>}</> },
    { key: "kv", header: "Khu vực", filter: loc.nut("kv"), mobile: "meta", render: (r) => r.khu_vuc_ten ?? r.khu_vuc_ma ?? "—" },
    { key: "gs", header: "GS được giao", filter: loc.nut("gs"), render: (r) => r.gs_ten ?? r.email_gs ?? "—" },
    { key: "hang", header: "Hàng", filter: loc.nut("hang"), render: (r) => `${HANG[r.hang ?? ""] ?? "—"} · ${TINH_TRANG[r.tinh_trang ?? ""] ?? "—"}` },
    { key: "nhan", header: "Nhãn hàng", filter: loc.nut("nhan"), render: (r) => r.nhan_hang ?? "—" },
    { key: "thung", header: "Số thùng", filter: loc.nut("thung"), render: (r) => r.so_thung ?? "—" },
    { key: "kho", header: "Kho nhận", filter: loc.nut("kho"), render: (r) => r.kho_nguoi_nhan ?? "—" },
    { key: "ngay", header: "Gửi GS lúc", filter: loc.nut("ngay"), mobile: "meta", render: (r) => ngayGio(r.tao_luc) },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          tabs={[{ key: "cho", label: `Chờ xác nhận${soCho ? ` (${soCho})` : ""}` }, { key: "xong", label: "Đã xử lý" }, { key: "all", label: "Tất cả" }]}
          active={tab}
          onChange={(k) => { setTab(k as typeof tab); setPage(1); }}
        />
        {soQua > 0 && <Badge tone="coral" solid>{soQua} phiếu quá hạn {q.data?.sla_gio ?? 8}h</Badge>}
      </div>
      <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs text-[var(--ink-500)]">
        Máy / hàng Kho đã nhận và chuyển cho Giám sát khu vực xác nhận. Xác nhận hoặc Từ chối trong {q.data?.sla_gio ?? 8} giờ làm việc — quá hạn sẽ vào "Quá hạn &amp; vi phạm".
      </div>
      {loc.thanh}
      <PaginatedTable
        columns={columns}
        rows={trang}
        isLoading={q.isLoading}
        isError={q.isError}
        onRetry={() => q.refetch()}
        page={page}
        pageSize={PAGE}
        total={loc.dong.length}
        onPageChange={setPage}
        onRowClick={(r) => setChon(r.id)}
        rowKey={(r) => r.id}
        emptyText={tab === "cho" ? "Không có máy nào chờ bạn xác nhận." : "Không có dữ liệu."}
        storageKey="gs-xac-nhan-may"
      />
      {chon && <ChiTietGsMay id={chon} onClose={() => setChon(null)} />}
    </div>
  );
}

function ChiTietGsMay({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const addToast = useToast();
  const [mo, setMo] = useState(false);
  const [tuChoi, setTuChoi] = useState(false);
  const [lyDo, setLyDo] = useState("");
  const [xem, setXem] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["gs-may", id], queryFn: () => api.get<{ phieu: Phieu; log: Log[]; anh: { id: string; file_name: string | null }[]; loi_anh: string | null; sla_gio: number }>(`/gs-xac-nhan-may/${encodeURIComponent(id)}`) });
  const xuLy = useMutation({
    mutationFn: (b: { ket_qua: "xac_nhan" | "tu_choi"; ly_do?: string }) => api.post(`/gs-xac-nhan-may/${encodeURIComponent(q.data!.phieu.id)}/xu-ly`, b),
    onSuccess: (_d, b) => {
      addToast(b.ket_qua === "xac_nhan" ? "Đã xác nhận — đã báo Kho" : "Đã từ chối — đã báo Kho");
      qc.invalidateQueries({ queryKey: ["gs-may"] });
      qc.invalidateQueries({ queryKey: ["notifications-count"] });
      onClose();
    },
    onError: (e) => addToast(describeApiError(e)),
  });
  const p = q.data?.phieu;
  const cho = p?.trang_thai === "Cho GS xac nhan";
  type Moc = { nhan: string; luc: string; kieu: "xong" | "dang" | "do" | "cho" };
  const moc: Moc[] = p ? [
    { nhan: "Kho nhận", luc: ngayGioIso(p.kho_nhan_luc), kieu: "xong" },
    { nhan: "Gửi GS", luc: ngayGio(p.tao_luc), kieu: "xong" },
    cho ? { nhan: p.qua_han ? "GS xác nhận — quá hạn" : "GS xác nhận", luc: `hạn ${ngayGio(p.han)}`, kieu: p.qua_han ? "do" : "dang" }
      : { nhan: p.nhan_tt, luc: ngayGio(p.xu_ly_luc ?? null), kieu: p.trang_thai === "GS da xac nhan" ? "xong" : p.trang_thai === "Da huy" ? "cho" : "do" },
  ] : [];
  const mau: Record<Moc["kieu"], string> = { xong: "var(--color-success)", dang: "var(--color-warning)", do: "var(--color-danger)", cho: "var(--color-border)" };
  const Hang = ({ k, v }: { k: string; v: React.ReactNode }) => <><dt className="text-[var(--color-text-secondary)]">{k}</dt><dd>{v}</dd></>;

  const nut = cho ? (
    tuChoi ? (
      <div className="flex w-full flex-col gap-2">
        <textarea className="w-full rounded-lg border border-[var(--line)] p-2 text-sm" rows={2} autoFocus placeholder="Lý do từ chối (bắt buộc)" value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setTuChoi(false)}>Huỷ</Btn>
          <Btn variant="danger" loading={xuLy.isPending} disabled={!lyDo.trim()} onClick={() => xuLy.mutate({ ket_qua: "tu_choi", ly_do: lyDo.trim() })}>Gửi từ chối</Btn>
        </div>
      </div>
    ) : (
      <div className="flex w-full justify-end gap-2">
        <Btn variant="subtle" onClick={() => setTuChoi(true)}>Từ chối</Btn>
        <Btn variant="success" loading={xuLy.isPending} onClick={() => xuLy.mutate({ ket_qua: "xac_nhan" })}>Xác nhận</Btn>
      </div>
    )
  ) : undefined;

  return (
    <>
      <Modal open onClose={onClose} title={p ? `Máy từ kho — ${p.ma_phieu}` : "Đang tải…"} width="max-w-2xl" footer={nut}>
        {q.isLoading && <div className="text-sm">Đang tải…</div>}
        {q.isError && <div className="text-sm text-[var(--color-danger)]">{describeApiError(q.error)}</div>}
        {p && <>
          <div className="mb-2 text-sm"><Badge tone={TONE[p.trang_thai] ?? "gray"}>{p.nhan_tt}</Badge>
            {cho && <span className={`ml-2 ${p.qua_han ? "text-[var(--color-danger)] font-semibold" : "text-[var(--color-warning)]"}`}>Hạn {ngayGio(p.han)} · {conLai(p.han)}</span>}</div>
          <div className="relative flex justify-between px-2 pt-2 pb-1">
            <div className="absolute left-8 right-8 top-[15px] h-[2px] bg-[var(--color-border)]" />
            {moc.map((m, i) => (
              <div key={i} className="relative flex w-1/3 flex-col items-center text-center" title={`${m.nhan} · ${m.luc}`}>
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white shadow" style={{ background: mau[m.kieu] }} />
                <span className="mt-1 text-xs font-semibold">{m.nhan}</span>
                <span className="text-[11px] text-[var(--color-text-secondary)]">{m.luc}</span>
              </div>
            ))}
          </div>
          <dl className="mt-3 grid grid-cols-[130px_1fr] gap-y-1.5 text-sm">
            <Hang k="Người gửi" v={<>{p.nguoi_gui ?? "—"}{p.loai_doi_tuong && ` (${DOI_TUONG[p.loai_doi_tuong] ?? p.loai_doi_tuong})`}{p.ktv_ma && ` · ${p.ktv_ma}`}</>} />
            <Hang k="Hàng" v={`${HANG[p.hang ?? ""] ?? "—"} · ${TINH_TRANG[p.tinh_trang ?? ""] ?? "—"} · ${p.nhan_hang ?? "—"}`} />
            <Hang k="Số thùng" v={p.so_thung ?? "—"} />
            <Hang k="Vận chuyển" v={[p.dvvc, p.ma_van_chuyen].filter(Boolean).join(" · ") || "—"} />
            <Hang k="Mã case / Lada" v={p.ma_yeu_cau ?? "—"} />
            <Hang k="Ghi chú Kho" v={p.ghi_chu ?? "—"} />
            <Hang k="Khu vực / GS" v={`${p.khu_vuc_ten ?? p.khu_vuc_ma ?? "—"} · ${p.gs_ten ?? p.email_gs ?? "GS khu vực"}`} />
            <Hang k="Kho nhận" v={`${p.kho_nguoi_nhan ?? "—"} · ${ngayGioIso(p.kho_nhan_luc)}`} />
            {p.ly_do && <Hang k="Lý do từ chối" v={<span className="text-[var(--color-danger)]">{p.ly_do}</span>} />}
          </dl>
          <div className="mt-3">
            <div className="mb-1 text-xs font-semibold text-[var(--color-text-secondary)]">Ảnh kiện hàng ({q.data!.anh.length})</div>
            {q.data!.loi_anh && <div className="text-xs text-[var(--color-danger)]">Chưa tải được ảnh: {q.data!.loi_anh}</div>}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {q.data!.anh.map((a) => {
                const src = `/api/gs-xac-nhan-may/${encodeURIComponent(p.id)}/anh/${encodeURIComponent(a.id)}`;
                return <button key={a.id} type="button" onClick={() => setXem(src)} className="aspect-square overflow-hidden rounded-xl bg-[var(--surface-soft)]">
                  <img src={src} alt={a.file_name ?? "Ảnh"} loading="lazy" className="h-full w-full object-cover" /></button>;
              })}
              {!q.data!.anh.length && !q.data!.loi_anh && <span className="text-xs text-[var(--color-text-secondary)]">Kho chưa tải ảnh.</span>}
            </div>
          </div>
          <button className="mt-3 text-sm font-semibold text-[var(--color-primary)]" onClick={() => setMo((x) => !x)}>{mo ? "▴ Thu gọn" : "▾ Xem chi tiết"}</button>
          {mo && (
            <div className="mt-2 space-y-1 text-sm">
              {q.data!.log.map((l) => (
                <div key={l.id} className="flex gap-3 border-b border-[var(--line)] py-1">
                  <span className="w-24 shrink-0 tabular text-[var(--color-text-secondary)]">{ngayGio(l.luc)}</span>
                  <span className="flex-1"><b>{({ "Cho GS xac nhan": "Kho gửi GS", "GS da xac nhan": "GS xác nhận", "GS tu choi": "GS từ chối", "Da huy": "Kho huỷ yêu cầu" } as Record<string, string>)[l.trang_thai] ?? l.trang_thai}</b>{l.ghi_chu && ` — ${l.ghi_chu}`}</span>
                  <span className="text-[var(--color-text-secondary)]">{l.nguoi_ten ?? l.nguoi ?? ""}</span>
                </div>
              ))}
            </div>
          )}
        </>}
      </Modal>
      {xem && (
        <div role="dialog" aria-label="Xem ảnh" onClick={() => setXem(null)} className="fixed inset-0 z-[1000] flex cursor-zoom-out items-center justify-center bg-black/85 p-4">
          <img src={xem} alt="Ảnh kiện hàng" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
    </>
  );
}
