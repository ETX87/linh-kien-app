// SO DEM DUNG CHUNG (v1.610, ra soat giao dien muc 12 - chu he thong: "chuyen ve chung 1 dang giao dien dem mau do"):
// vien do chu trang; dang chon (chon) = vien trang chu do; 0 / khong co = AN; > 99 = "99+".
// Moi so dem tren menu / tab / nut loc nhanh / nut "Cần làm" dung component nay (khong tu ve "(n)" hay vien cam / xam).
export function SoDem({ n, chon, className = "" }: { n?: number | null; chon?: boolean; className?: string }) {
  if (!n || n <= 0) return null;
  return (
    <span
      className={`inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[10.5px] font-bold leading-none tabular-nums ${
        chon ? "bg-[var(--color-surface)] text-[var(--color-danger)]" : "bg-[var(--color-danger)] text-white"
      } ${className}`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
