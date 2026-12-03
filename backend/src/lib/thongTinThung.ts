// Thong tin thung hang Kho gui KTV (v1.589) - noi them vao thong bao "Kho da gui hang" de KTV thay ngay
// ma van don + ghi chu Kho nhap, khong phai mo chi tiet phieu. Dung chung cho POST /phieu-xuat-kho/:id/log
// (Kho dang nhap) va partnerKho (khovan goi qua API).
export function thongTinThung(maVanDon?: string | null, ghiChu?: string | null): string {
  const phan: string[] = [];
  if (maVanDon?.trim()) phan.push(`Mã vận đơn: ${maVanDon.trim()}`);
  if (ghiChu?.trim()) phan.push(`Ghi chú Kho: ${ghiChu.trim()}`);
  return phan.length ? ` — ${phan.join(" · ")}` : "";
}
