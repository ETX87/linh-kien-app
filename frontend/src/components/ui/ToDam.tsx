import { doanToDam, type ToDamSpec } from "../../lib/timLinhKien";

// To dam phan khop tu khoa trong ten (2026-10-04, bo tim linh kien) - so khop khong dau, hien nguyen chu goc.
// LUON boc chu trong <span>, khong tra chu tran (v1.641): trinh duyet tu dich trang (Google Dịch) thay nut chu bang <font>, luc doi tu
// "chua to dam" sang "to dam" React go nut chu cu khong con o do -> loi removeChild, vo ca man tao don.
export function ToDam({ text, spec }: { text: string; spec?: ToDamSpec | null }) {
  if (!spec || (spec.sub.length === 0 && spec.tok.length === 0)) return <span key="ca-cau">{text}</span>;
  return (
    <>
      {doanToDam(text, spec).map((d, i) =>
        d.dam ? (
          <mark key={i} className="rounded-[3px] bg-[var(--color-primary-soft)] text-[var(--color-primary-dark)] font-bold">
            {d.s}
          </mark>
        ) : (
          <span key={i}>{d.s}</span>
        ),
      )}
    </>
  );
}
