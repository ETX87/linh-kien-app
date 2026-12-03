-- v1.587 (03/12/2026): "BC KPIs tháng" - ban chup bao cao KPIs theo thang, TINH 1 LAN khi co nguoi tai lan dau, sau do giu nguyen
-- (khong tu tinh lai) cho toi khi co nguoi bam "Tính lại". Xem backend/src/routes/bcKpiThang.ts.
-- Payload (tong hop + chi tiet tung don, ~3 MB/thang) vuot gioi han 2 MB/dong cua D1 nen cat thanh nhieu phan o bang _phan.
CREATE TABLE bc_kpi_thang (
    thang       TEXT PRIMARY KEY,          -- 'YYYY-MM'
    chot_den    TEXT NOT NULL,             -- moc chot so lieu (gio VN, KHONG bao gom): 00:00 ngay tai neu thang dang chay, 00:00 ngay 1 thang sau neu thang cu
    tao_luc     TEXT NOT NULL,             -- luc tinh (gio VN)
    nguoi_tao   TEXT NOT NULL,             -- email nguoi bam tai / tinh lai
    so_phan     INTEGER NOT NULL,
    tom_tat     TEXT NOT NULL              -- JSON nho: so don, so phieu, ty le theo mien (hien danh sach thang)
);

CREATE TABLE bc_kpi_thang_phan (
    thang    TEXT NOT NULL,
    phan     INTEGER NOT NULL,
    du_lieu  TEXT NOT NULL,
    PRIMARY KEY (thang, phan)
);
