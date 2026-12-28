// Kiem tra TDH-065 (dong bo ten linh kien sang don chua chot) tren SQLite trong bo nho dung tu migrations/: node scripts/kiem-tra-tdh065.mjs
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tdh065-"));
await build({ stdin: { contents: `export { runGia88Sync, runGia88SyncWithState } from "./backend/src/lib/gia88Sync"; export { signSession } from "./backend/src/lib/jwt"; export { nowVN } from "./backend/src/lib/vnTime"; export { lenhDongBoTen } from "./backend/src/lib/dongBoDonDanhMuc"; export * from "./backend/src/lib/pxkRecalculate"; export * from "./backend/src/lib/doiGia"; export { default as px } from "./backend/src/routes/phieuXuatKho"; export { default as st } from "./backend/src/routes/settingsDatMua"; export { default as lk } from "./backend/src/routes/lkSettings";`, resolveDir: GOC, loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: path.join(tmp, "m.mjs"), logLevel: "error" });
const m = await import(pathToFileURL(path.join(tmp, "m.mjs")).href);
const sq = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false }); const loi = [];
for (const f of fs.readdirSync(path.join(GOC, "migrations")).sort()) try { sq.exec(fs.readFileSync(path.join(GOC, "migrations", f), "utf8")); } catch (e) { loi.push(`${f}: ${e.message}`); }
if (loi.length) console.log("migration loi:", loi);
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), chay() { const s = sq.prepare(sql); const p = b.map((v) => (v === undefined ? null : v)); if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /RETURNING/i.test(sql)) return { results: s.all(...p).map((r) => ({ ...r })), meta: {} }; return { results: [], meta: { changes: Number(s.run(...p).changes) } }; }, async all() { return this.chay(); }, async run() { return this.chay(); }, async first(c) { const r = this.chay().results[0] ?? null; return c && r ? r[c] : r; } });
const db = { prepare: (s) => st(s), async batch(ds) { sq.exec("BEGIN"); try { const r = ds.map((d) => d.chay()); sq.exec("COMMIT"); return r; } catch (e) { sq.exec("ROLLBACK"); throw e; } } };
let gia88 = []; // bang gia doi tac gia lap; moi duong khac bi chan
globalThis.fetch = async (u) => { if (String(u).startsWith("http://gia88")) return Response.json({ brand: "3t", count: gia88.length, items: gia88 }); throw new Error("chan mang trong kiem tra"); };
const env = { DB: db, SESSION_SECRET: "thu", GIA88_BASE_URL: "http://gia88", GIA88_API_KEY: "x" };
const q = (s, ...b) => sq.prepare(s).all(...b).map((r) => ({ ...r }));
const chen = (bang, o) => { sq.exec("PRAGMA foreign_keys = OFF"); const x = { ...o }; for (const c of q(`PRAGMA table_info(${bang})`)) if (c.notnull && c.dflt_value === null && !(c.name in x) && !(c.pk && c.type === "INTEGER")) x[c.name] = /INT|REAL|NUM/i.test(c.type) ? 0 : "x"; sq.prepare(`INSERT INTO ${bang} (${Object.keys(x)}) VALUES (${Object.keys(x).map(() => "?")})`).run(...Object.values(x)); };
let dem = 0; const ok = (ten, f) => { f(); dem++; console.log("  ✓", ten); };
const nay = m.nowVN();
const item = (ma, ten, o = {}) => ({ ma, tenLinhKien: ten, giaNY: 100000, giaKTV: 80000, giaDuPhong: 60000, giaEU: 120000, donViNhap: null, nhanHang: null, thietBi: null, donViTinh: null, ghiChuDacBiet: null, camBan: false, boMa: false, ...o });

chen("users", { email: "mh@t", ten: "Mua hang", la_mua_hang: 1, trang_thai_duyet: "Da duyet" });
chen("users", { email: "ad@t", ten: "Admin", vai_tro: "Admin", trang_thai_duyet: "Da duyet" });
const lk = (ma, ten, o = {}) => chen("linh_kien", { ma_linh_kien: ma, ten_linh_kien: ten, gia_ban: 100000, gia_du_phong: 60000, gia_eu: 120000, gia_tri_cong_no: 80000, cam_ban: 0, bo_ma: 0, trang_thai_ma: "Da xac nhan", co_tren_gia88: 1, don_vi: "Linh kiện", nhom_lk: "karofi", ...o });
const don = (id, ma, ten, o = {}) => chen("dat_don_hang", { id, ma_lk: ma, ten_lk_snapshot: ten, loai_don: "mua", so_luong_de_xuat: 1, trang_thai_hien_tai: "TN da duyet", nguoi_tao: "ad@t", ngay_tao: nay, ...o });
const pxk = (id, tt, dons) => { chen("phieu_xuat_kho", { id, ma_xuat_kho: id, trang_thai_hien_tai: tt, nguoi_tao: "ad@t", loai_don: "mua" }); for (const d of dons) chen("phieu_xuat_kho_dong", { phieu_xuat_kho_id: id, dat_don_hang_id: d }); };
const ten = (id) => q("SELECT ten_lk_snapshot v FROM dat_don_hang WHERE id = ?", id)[0].v;
const thb = (id, ma, t, tt) => chen("thieu_hang_bh", { id, nguon_id: id, ma_lk: ma, ten_lk: t, trang_thai: tt, ngay_tao: nay, ngay_cap_nhat: "2026-01-01 00:00:00" });
const tenThb = (id) => q("SELECT ten_lk v FROM thieu_hang_bh WHERE id = ?", id)[0].v;
const log = (ma, h) => q("SELECT * FROM linh_kien_log WHERE ma_linh_kien = ? AND hanh_dong = ? ORDER BY id", ma, h);

// moi trang thai trong bang pham vi cua BRD
const bo = (ma, cu) => {
  const d = (n, o) => don(`${ma}-${n}`, ma, cu, o);
  d("cho-hang", { trang_thai_hien_tai: "Cho hang" }); d("cho-tt", { trang_thai_hien_tai: "Cho thanh toan" }); d("tra", { loai_don: "tra_hang", trang_thai_hien_tai: "Cho kho xac nhan" });
  d("cho-gom", {}); d("dang-tao", {}); d("cho-kt", {}); d("mo-lai", {}); d("da-chot", {}); d("dang-gui", {}); d("da-nhan", {}); d("tru-kho", {});
  d("huy", { trang_thai_hien_tai: "Da huy" }); d("tu-choi", { trang_thai_hien_tai: "TN tu choi" }); d("tra-tu-choi", { loai_don: "tra_hang", trang_thai_hien_tai: "Tu choi" });
  d("sua-chua", { nguon_ngoai: "suachua", nguon_ngoai_id: ma, trang_thai_hien_tai: "SC cho kho in" });
  pxk(`P-${ma}-1`, "Dang tao phieu", [`${ma}-dang-tao`]); pxk(`P-${ma}-2`, "Cho ke toan", [`${ma}-cho-kt`]); pxk(`P-${ma}-3`, "Da chot xong don xuat", [`${ma}-da-chot`]);
  pxk(`P-${ma}-4`, "Dang gui KTV", [`${ma}-dang-gui`]); pxk(`P-${ma}-5`, "KTV da nhan", [`${ma}-da-nhan`]); pxk(`P-${ma}-6`, "Hang tru kho", [`${ma}-tru-kho`]);
  pxk(`P-${ma}-7`, "Ke toan huy", [`${ma}-mo-lai`]); pxk(`P-${ma}-8`, "Dang tao phieu", [`${ma}-mo-lai`]);
  thb(`THB-${ma}-mo`, ma, cu, "Cho mua hang"); thb(`THB-${ma}-dong`, ma, cu, "Kho xac nhan hang da ve");
};
const DOI = ["cho-hang", "cho-tt", "tra", "cho-gom", "dang-tao", "cho-kt", "mo-lai"], GIU = ["da-chot", "dang-gui", "da-nhan", "tru-kho", "huy", "tu-choi", "tra-tu-choi", "sua-chua"];
const dung = (ma, moi, cu) => { for (const n of DOI) assert.equal(ten(`${ma}-${n}`), moi, `${ma}-${n} phai doi`); for (const n of GIU) assert.equal(ten(`${ma}-${n}`), cu, `${ma}-${n} phai giu`); };

const { Hono } = await import("hono"); const app = new Hono(); app.route("/api/settings", m.st); app.route("/api/lk-settings", m.lk); app.route("/api/phieu-xuat-kho", m.px);
const nen = []; const ctx = { waitUntil: (p) => nen.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} };
const goi = async (e, d, body, method = "POST") => { const r = await app.request(d, { method, headers: { Cookie: `dvbh_session=${await m.signSession({ email: e }, "thu", 72 * 3600)}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }, env, ctx); const o = { ma: r.status, d: await r.json().catch(() => null) }; while (nen.length) await nen.shift(); return o; };

console.log("1. gia88 doi ten ma dang dung");
lk("A1", "Ten cu"); bo("A1", "Ten cu"); lk("A2", "Khong doi"); don("A2-x", "A2", "Ten la");
gia88 = [item("A1", "Ten moi"), item("A2", "Khong doi")];
await m.runGia88Sync(env, db);
ok("don chua chot doi ten, don da chot / da xuat / huy / Sua chua giu nguyen", () => dung("A1", "Ten moi", "Ten cu"));
ok("ticket THB mo doi ten, ticket dong giu; ngay cap nhat khong doi", () => { assert.equal(tenThb("THB-A1-mo"), "Ten moi"); assert.equal(tenThb("THB-A1-dong"), "Ten cu"); assert.equal(q("SELECT ngay_cap_nhat v FROM thieu_hang_bh WHERE id='THB-A1-mo'")[0].v, "2026-01-01 00:00:00"); });
ok("Lich su ma: Doi ten gia88 + Dong bo ten don dung so", () => { const a = log("A1", "Doi ten gia88"), b = log("A1", "Dong bo ten don"); assert.equal(a.length, 1); assert.deepEqual([a[0].ten_cu, a[0].ten_moi], ["Ten cu", "Ten moi"]); assert.equal(b.length, 1); assert.equal(b[0].so_don, DOI.length); assert.match(b[0].ghi_chu, /7 đơn chưa chốt, 1 ticket/); });
ok("ma khong doi ten trong luot nay -> khong dung toi", () => { assert.equal(ten("A2-x"), "Ten la"); assert.equal(log("A2", "Dong bo ten don").length, 0); });
await m.runGia88Sync(env, db);
ok("chay lai: khong doi gi, khong ghi them", () => { assert.equal(log("A1", "Dong bo ten don").length, 1); assert.equal(log("A1", "Doi ten gia88").length, 1); });
gia88 = [item("A1", "Ten moi", { giaNY: 111000 }), item("A2", "Khong doi")]; await m.runGia88Sync(env, db);
ok("chi doi gia: khong ghi log ten", () => assert.equal(log("A1", "Doi ten gia88").length, 1));

console.log("2. Ma Cho xet duyet");
lk("B1", "Tam B1", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B1", "Tam B1"); gia88.push(item("B1", "Chuan B1")); await m.runGia88Sync(env, db);
ok("gia88 co dung ma: tu dong duyet, chi don chua chot doi ten", () => { dung("B1", "Chuan B1", "Tam B1"); assert.equal(q("SELECT trang_thai_ma v FROM linh_kien WHERE ma_linh_kien='B1'")[0].v, "Tu dong duyet"); });
lk("B2", "Tam B2", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B2", "Tam B2");
let r = await goi("mh@t", "/api/settings/linh-kien/B2/cap-nhat-cho-duyet", { ten_moi: "Sua B2" });
ok("Mua hang cap nhat ten (van cho duyet)", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B2", "Sua B2", "Tam B2"); });
r = await goi("mh@t", "/api/settings/linh-kien/B2/xac-nhan", { ten_moi: "Chuan B2" });
ok("Mua hang xac nhan co sua ten", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B2", "Chuan B2", "Tam B2"); assert.equal(log("B2", "Dong bo ten don").at(-1).nguoi_thuc_hien, "mh@t"); });
lk("B3", "Tam B3", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B3", "Tam B3");
r = await goi("mh@t", "/api/settings/linh-kien/B3/xac-nhan", { ma_moi: "B3M", ten_moi: "Chuan B3" });
ok("doi ma: moi don sang ma moi, ten chi doi o don chua chot; ticket mo lay ten ma moi", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B3", "Chuan B3", "Tam B3"); assert.equal(q("SELECT COUNT(*) n FROM dat_don_hang WHERE id LIKE 'B3-%' AND ma_lk='B3' AND nguon_ngoai IS NULL")[0].n, 0); assert.equal(tenThb("THB-B3-mo"), "Chuan B3"); assert.equal(tenThb("THB-B3-dong"), "Tam B3"); });
lk("B4", "Tam B4", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B4", "Tam B4"); lk("B4D", "Dich B4");
r = await goi("mh@t", "/api/settings/linh-kien/B4/gop", { ma_dich: "B4D" });
ok("gop ma: don da chot giu ten cu", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B4", "Dich B4", "Tam B4"); });

console.log("3. Sua ten o man danh muc / import");
lk("C1", "Cu C1"); bo("C1", "Cu C1");
r = await goi("ad@t", "/api/lk-settings/danh-muc", { ma_linh_kien: "C1", ten_linh_kien: "Moi C1", don_vi: "Linh kiện" });
ok("them / sua danh muc doi ten", () => { assert.ok([200, 201].includes(r.ma), JSON.stringify(r)); dung("C1", "Moi C1", "Cu C1"); });
lk("C2", "Cu C2"); bo("C2", "Cu C2");
r = await goi("ad@t", "/api/settings/linh-kien/bulk-import", { rows: [{ ma_linh_kien: "C2", ten_linh_kien: "Moi C2" }, { ma_linh_kien: "A2" }], isLast: true });
ok("import hang loat doi ten; dong khong ghi ten khong dung toi don", () => { assert.equal(r.ma, 200, JSON.stringify(r)); dung("C2", "Moi C2", "Cu C2"); assert.equal(ten("A2-x"), "Ten la"); });

console.log("4. Don gia luu luc khoa tien (phan 2)");
const GIA = (o) => ({ giaNY: 300000, giaKTV: 200000, giaDuPhong: 150000, ...o });
for (const e of ["k1@t", "k2@t", "k3@t", "k4@t", "k5@t"]) chen("users", { email: e, ten: e, la_ktv_dvbh: 1, trang_thai_duyet: "Da duyet" });
chen("users", { email: "kt@t", ten: "Ke toan", la_ke_toan: 1, trang_thai_duyet: "Da duyet" });
const lkG = (ma, o = {}) => lk(ma, ma, { gia_ban: 300000, gia_tri_cong_no: 200000, gia_du_phong: 150000, ...o });
lkG("G1"); lkG("G2"); lkG("G3", { don_vi: "Đình tủ" });
const phieu = async (id, email, dons, tt = "Dang tao phieu", ct = "Cho KTV chuyen") => {
  dons.forEach(([ma, sl, o], i) => don(`${id}-${i}`, ma, ma, { nguoi_nhan_hang: email, so_luong_de_xuat: sl, loai_de_xuat: "MUA HÀNG", gia_de_xuat: 300000, ...o }));
  chen("phieu_xuat_kho", { id, ma_xuat_kho: id, trang_thai_hien_tai: "Dang tao phieu", nguoi_tao: "kt@t", loai_don: "mua", nguoi_nhan_hang: email, ngay_tao: nay, da_thanh_toan: 0 });
  dons.forEach((_, i) => chen("phieu_xuat_kho_dong", { phieu_xuat_kho_id: id, dat_don_hang_id: `${id}-${i}` }));
  await m.taiTinhPxk(db, id); sq.prepare("UPDATE phieu_xuat_kho SET trang_thai_hien_tai = ?, trang_thai_chuyen_tien = ? WHERE id = ?").run(tt, ct, id);
};
const tienP = async (id) => (await m.tinhToanPxk(db, q("SELECT dat_don_hang_id v FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?", id).map((r) => r.v))).total;
const khoaG = (id) => { const v = q("SELECT gia_khoa v FROM dat_don_hang WHERE id = ?", id)[0].v; return v ? JSON.parse(v) : null; };
await phieu("K1", "k1@t", [["G1", 2], ["G3", 1]], "Cho ke toan", "TN da duyet"); // da khoa, CO luu gia
await phieu("K2", "k2@t", [["G1", 2]], "Da chot xong don xuat", "TN da duyet"); // da khoa, CHUA luu (phieu cu)
await phieu("K3", "k3@t", [["G1", 2]]); // chua khoa
await phieu("K4", "k4@t", [["G1", 2]], "Dang tao phieu", "TN da duyet"); chen("khoan_chuyen_tien", { phieu_xuat_kho_id: "K4", trang_thai: "Da duyet" }); // Ke toan da duyet tien
await m.khoaDonGiaPxk(db, "K1"); await m.khoaDonGiaPxk(db, "K3"); await m.khoaDonGiaPxk(db, "K4");
const truoc = { K1: await tienP("K1"), K2: await tienP("K2"), K3: await tienP("K3"), K4: await tienP("K4") };
ok("luu don gia khong lam doi tien: gia KTV 200k x 2 + dinh tu 85%", () => { assert.equal(truoc.K1, 400000 + 255000); assert.equal(truoc.K2, 400000); assert.deepEqual([khoaG("K1-0").don_gia, khoaG("K1-0").ma, khoaG("K1-1").don_gia, khoaG("K1-1").ma], [200000, "GIA_KTV", 255000, "DINH_TU"]); });
ok("phieu chua khoa khong luu; phieu Ke toan da duyet tien (con Dang tao phieu) co luu", () => { assert.equal(khoaG("K3-0"), null); assert.equal(khoaG("K4-0").don_gia, 200000); assert.equal(khoaG("K2-0"), null); });
gia88 = [item("G1", "G1", GIA({ giaNY: 330000, giaKTV: 220000 })), item("G2", "G2", GIA()), item("G3", "G3", GIA({ giaNY: 400000 }))];
await m.runGia88Sync(env, db);
const sau = { K1: await tienP("K1"), K2: await tienP("K2"), K3: await tienP("K3"), K4: await tienP("K4") };
ok("gia88 tang gia: phieu da khoa / da chot giu nguyen (ke ca phieu cu chua luu), phieu chua khoa theo gia moi", () => { assert.equal(sau.K1, truoc.K1); assert.equal(sau.K2, truoc.K2); assert.equal(sau.K4, truoc.K4); assert.equal(sau.K3, 440000); assert.equal(khoaG("K2-0").don_gia, 200000); });
sq.exec("UPDATE dat_don_hang SET gia_chot = 180000 WHERE id = 'K1-0'"); const coChot = await tienP("K1"); sq.exec("UPDATE dat_don_hang SET gia_chot = NULL WHERE id = 'K1-0'"); const boChot = await tienP("K1");
ok("gia chot tay van thang; bo gia chot -> ve gia da luu", () => { assert.equal(coChot, 360000 + 255000); assert.equal(boChot, truoc.K1); });
sq.exec("UPDATE dat_don_hang SET so_luong_de_xuat = 3 WHERE id = 'K1-0'"); const sl3 = await tienP("K1"); sq.exec("UPDATE dat_don_hang SET so_luong_de_xuat = 2 WHERE id = 'K1-0'");
ok("sua SL dong da khoa: SL moi x gia da luu", () => assert.equal(sl3, 600000 + 255000));
sq.exec("UPDATE dat_don_hang SET yeu_cau_hoa_don = 'Có' WHERE id = 'K1-1'");
ok("doi yeu cau hoa don -> bo gia da luu cua dong do, dong khac giu", () => { assert.equal(khoaG("K1-1"), null); assert.equal(khoaG("K1-0").don_gia, 200000); });
await m.khoaDonGiaPxk(db, "K1");
ok("luu lai dong vua sua theo gia niem yet hien tai", () => assert.deepEqual([khoaG("K1-1").don_gia, khoaG("K1-1").ma], [400000, "KHONG_CK"]));
sq.exec("UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'Cho KTV chuyen' WHERE id = 'K4'"); const mo = await tienP("K4");
ok("Ke toan huy duyet -> bo gia da luu, tinh gia moi", () => { assert.equal(khoaG("K4-0"), null); assert.equal(mo, 440000); });
sq.exec("DELETE FROM phieu_xuat_kho_dong WHERE dat_don_hang_id = 'K1-0'"); ok("don roi phieu -> bo gia da luu", () => assert.equal(khoaG("K1-0"), null));
lkG("H1", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); lkG("H2", { gia_ban: 900000, gia_tri_cong_no: 700000 });
await phieu("K5", "k5@t", [["H1", 2]], "Cho ke toan", "TN da duyet"); const t5 = await tienP("K5");
r = await goi("mh@t", "/api/settings/linh-kien/H1/gia-tam", { gia_ban: 350000, gia_tri_cong_no: 250000 }); const t5b = await tienP("K5");
ok("Mua hang nhap gia tam: phieu da khoa giu gia", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); assert.equal(t5, 400000); assert.equal(t5b, t5); });
r = await goi("mh@t", "/api/settings/linh-kien/H1/gop", { ma_dich: "H2" }); const t5c = await tienP("K5");
ok("gop sang ma khac gia: phieu da khoa giu gia, don mang ma moi", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); assert.equal(t5c, t5); assert.equal(q("SELECT ma_lk v FROM dat_don_hang WHERE id='K5-0'")[0].v, "H2"); });
await phieu("K6", "k5@t", [["G2", 2]]); sq.exec("UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'KTV da chuyen', so_tien_can_chuyen = 400000, da_thanh_toan = 0, bang_chung_chuyen_tien_anh = '[\"a\"]' WHERE id = 'K6'");
r = await goi("kt@t", "/api/phieu-xuat-kho/K6/chuyen-tien", { trang_thai: "TN da duyet", so_tien_thuc_nhan: 400000 }, "PATCH");
ok("Ke toan bam duyet tien tren phieu -> luu don gia ngay", () => { assert.equal(r.ma, 200, JSON.stringify(r)); assert.equal(khoaG("K6-0")?.don_gia, 200000); });

console.log("5. Gia doi -> phieu chua khoa (phan 3)");
for (const e of ["n1@t", "n2@t", "n3@t", "n4@t", "n5@t", "n6@t", "n7@t"]) chen("users", { email: e, ten: e, la_ktv_dvbh: 1, trang_thai_duyet: "Da duyet" });
for (const ma of ["P1", "P2", "P3"]) lkG(ma);
const P = (id) => q("SELECT * FROM phieu_xuat_kho WHERE id = ?", id)[0]; const gd = (id) => JSON.parse(P(id).gia_doi ?? "null");
const logP = (id) => q("SELECT ghi_chu, nguoi_xu_ly FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = ? AND trang_thai = 'Da sua tong tien can chuyen' ORDER BY id DESC LIMIT 1", id)[0];
const tb = (e) => q("SELECT * FROM thong_bao_ktv WHERE nguoi_nhan = ? ORDER BY rowid", e);
const bangGia = (o) => ["G1", "G2", "G3", "P1", "P2", "P3"].map((ma) => { const l = q("SELECT gia_ban ny, gia_tri_cong_no ktv, gia_du_phong dp FROM linh_kien WHERE ma_linh_kien = ?", ma)[0]; const n = { ...l, ...(o[ma] ?? {}) }; return item(ma, ma, { giaNY: n.ny, giaKTV: n.ktv, giaDuPhong: n.dp }); });
const dem0 = async (o) => { gia88 = bangGia(o); await m.runGia88SyncWithState(env, db); };
const daChuyen = (id, them = "") => sq.exec(`UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'KTV da chuyen', ngay_ktv_chuyen = '2026-12-27 10:00:00', bang_chung_chuyen_tien_anh = '["a"]'${them} WHERE id = '${id}'`);
await phieu("N1", "n1@t", [["P1", 2]]);                                    // KTV chua chuyen
await phieu("N2", "n2@t", [["P1", 2]]); daChuyen("N2");                     // KTV da chuyen 400k, Ke toan chua duyet
await phieu("N3", "n3@t", [["P1", 2]], "Cho ke toan", "TN da duyet"); await m.khoaDonGiaPxk(db, "N3"); // da khoa
don("N4-0", "P1", "P1", { nguoi_nhan_hang: "n4@t", so_luong_de_xuat: 2, loai_de_xuat: "MUA HÀNG", gia_de_xuat: 300000, trang_thai_hien_tai: "Cho hang" }); // chua vao phieu
don("N4-1", "P1", "P1", { nguoi_nhan_hang: "n4@t", so_luong_de_xuat: 1, loai_de_xuat: "MUA HÀNG", gia_de_xuat: 300000, gia_chot: 111000, trang_thai_hien_tai: "Cho hang" }); // gia chot tay
await phieu("N5", "n5@t", [["P1", 2, { gia_chot: 190000 }]]);               // gia chot tay trong phieu
await dem0({ P1: { ny: 330000, ktv: 214000 } });
ok("gia88_sync_state ok, hang doi rong", () => { assert.equal(q("SELECT last_status v FROM gia88_sync_state")[0].v, "ok"); assert.equal(q("SELECT COUNT(*) n FROM gia_doi_cho_tinh")[0].n, 0); });
ok("KTV chua chuyen: tinh lai ngay, khong bao", () => { assert.equal(P("N1").so_tien_can_chuyen, 428000); assert.equal(P("N1").trang_thai_chuyen_tien, "Cho KTV chuyen"); assert.equal(tb("n1@t").length, 0); assert.equal(gd("N1").da_chuyen, null); });
ok("KTV da chuyen, gia tang: ve Cho KTV chuyen, thieu 28.000", () => { const p = P("N2"), g = gd("N2"); assert.equal(p.so_tien_can_chuyen, 428000); assert.equal(p.trang_thai_chuyen_tien, "Cho KTV chuyen"); assert.deepEqual([g.da_chuyen, g.bo_sung, g.tien_cu, g.tien_moi], [400000, 28000, 400000, 428000]); assert.deepEqual([g.dong[0].ma, g.dong[0].cu, g.dong[0].moi, g.dong[0].sl], ["P1", 300000, 330000, 2]); });
ok("log phieu ghi ro ly do + so bo sung, nguoi = nguoi tao phieu, noi dung ghi He thong", () => { const l = logP("N2"); assert.match(l.ghi_chu, /400\.000đ → 428\.000đ/); assert.match(l.ghi_chu, /Hệ thống: giá danh mục P1 đổi 300\.000 → 330\.000/); assert.match(l.ghi_chu, /Đã báo KTV chuyển bổ sung 28\.000đ/); assert.equal(l.nguoi_xu_ly, "kt@t"); });
ok("bao KTV dung 1 lan, dung so", () => { const t = tb("n2@t"); assert.equal(t.length, 1, JSON.stringify(t)); assert.match(JSON.stringify(t[0]), /Cần chuyển bổ sung 28\.000đ/); assert.match(JSON.stringify(t[0]), /Đã chuyển 400\.000đ, cần 428\.000đ/); });
ok("phieu da khoa: khong doi tien, khong bao, khong o canh bao", () => { assert.equal(P("N3").so_tien_can_chuyen, 400000); assert.equal(P("N3").gia_doi, null); assert.equal(tb("n3@t").length, 0); });
ok("don chua vao phieu: gia chup theo gia moi; don gia chot tay giu", () => { assert.equal(q("SELECT gia_de_xuat v FROM dat_don_hang WHERE id='N4-0'")[0].v, 330000); assert.equal(q("SELECT gia_de_xuat v FROM dat_don_hang WHERE id='N4-1'")[0].v, 300000); assert.equal(P("N5").so_tien_can_chuyen, 380000); assert.equal(q("SELECT gia_de_xuat v FROM dat_don_hang WHERE id='N3-0'")[0].v, 300000); });
ok("Lich su ma: Doi gia + Dong bo gia don", () => { const a = log("P1", "Doi gia gia88").at(-1), b = log("P1", "Dong bo gia don").at(-1); assert.equal(JSON.parse(a.gia_cu).ny, 300000); assert.equal(JSON.parse(a.gia_moi).ny, 330000); assert.match(b.ghi_chu, /3 đơn chưa khoá tiền, 2 phiếu tính lại tiền, 1 phiếu đã khoá/); });
const nLog = q("SELECT COUNT(*) n FROM linh_kien_log")[0].n, nTb = q("SELECT COUNT(*) n FROM thong_bao_ktv")[0].n; await dem0({});
ok("chay lai khi gia khong doi: khong ghi, khong bao them", () => { assert.equal(q("SELECT COUNT(*) n FROM linh_kien_log")[0].n, nLog); assert.equal(q("SELECT COUNT(*) n FROM thong_bao_ktv")[0].n, nTb); });
await dem0({ P1: { ny: 340000, ktv: 220000 } });
ok("gia tang lan 2 khi dang cho bo sung: cong don theo so da chuyen (thieu 40.000)", () => { const g = gd("N2"); assert.deepEqual([g.da_chuyen, g.bo_sung, g.tien_cu], [400000, 40000, 400000]); assert.equal(P("N2").trang_thai_chuyen_tien, "Cho KTV chuyen"); });
await dem0({ P1: { ny: 290000, ktv: 195000 } });
ok("gia giam ve duoi so da chuyen: phieu ve KTV da chuyen, thua 10.000, giu ngay chuyen", () => { const p = P("N2"), g = gd("N2"); assert.equal(p.trang_thai_chuyen_tien, "KTV da chuyen"); assert.equal(p.so_tien_can_chuyen, 390000); assert.equal(g.bo_sung, -10000); assert.equal(p.ngay_ktv_chuyen, "2026-12-27 10:00:00"); assert.match(JSON.stringify(tb("n2@t").at(-1)), /thừa 10\.000đ vào quỹ/); });
await phieu("N6", "n6@t", [["P2", 2]]); daChuyen("N6"); await dem0({ P2: { ny: 280000, ktv: 190000 } });
ok("KTV da chuyen, gia giam: giu KTV da chuyen, khong bat chuyen lai", () => { const p = P("N6"); assert.equal(p.trang_thai_chuyen_tien, "KTV da chuyen"); assert.equal(p.so_tien_can_chuyen, 380000); assert.match(logP("N6").ghi_chu, /không phải chuyển thêm/); });
r = await goi("kt@t", "/api/phieu-xuat-kho/N6/chuyen-tien", { trang_thai: "TN da duyet", so_tien_thuc_nhan: 400000 }, "PATCH");
ok("Ke toan duyet theo so thuc nhan: thua 20.000 vao quy KTV, gia da luu = gia moi", () => { assert.equal(r.ma, 200, JSON.stringify(r)); assert.equal(q("SELECT so_du v FROM quy_ktv WHERE email='n6@t'")[0].v, 20000); assert.equal(khoaG("N6-0").don_gia, 190000); });
r = await goi("kt@t", "/api/phieu-xuat-kho/N2/chuyen-tien", { trang_thai: "TN da duyet" }, "PATCH");
ok("Ke toan duyet khong go so: mac dinh nhan du so KTV da chuyen, thua 10.000 vao quy", () => { assert.equal(r.ma, 200, JSON.stringify(r)); assert.equal(q("SELECT so_du v FROM quy_ktv WHERE email='n2@t'")[0].v, 10000); });
await phieu("N7", "n7@t", [["P3", 2]]); daChuyen("N7"); chen("quy_ktv", { email: "n7@t", so_du: 0 }); await dem0({ P3: { ny: 330000, ktv: 215000 } });
r = await goi("ad@t", "/api/phieu-xuat-kho/N7/chuyen-tien", { trang_thai: "KTV da chuyen", bang_chung_chuyen_tien_ghi_chu: "CK bo sung 30k" }, "PATCH");
ok("KTV xac nhan chuyen bo sung: o canh bao danh dau xong", () => { assert.equal(r.ma, 200, JSON.stringify(r)); assert.equal(gd("N7").xong, 1); assert.equal(P("N7").trang_thai_chuyen_tien, "KTV da chuyen"); });
await dem0({ P3: { ny: 340000, ktv: 220000 } });
ok("gia tang tiep sau khi da bo sung: tinh tu so moi da chuyen (430k -> 440k thieu 10k)", () => assert.deepEqual([gd("N7").da_chuyen, gd("N7").bo_sung], [430000, 10000]));
console.log("6. Canh bao Ke toan: phieu da khoa ma gia doi (phan 4)");
for (const e of ["c1@t", "c2@t", "c3@t", "c4@t", "c5@t"]) chen("users", { email: e, ten: e, la_ktv_dvbh: 1, trang_thai_duyet: "Da duyet" });
for (const ma of ["Q1", "Q2"]) lkG(ma);
const cb = (id, tt) => q(`SELECT * FROM canh_bao_gia_lk WHERE phieu_xuat_kho_id = ? ${tt ? `AND trang_thai = '${tt}'` : ""} ORDER BY id`, id);
const giaQ = async (o) => { gia88 = [...bangGia({}), ...["Q1", "Q2"].map((ma) => { const l = q("SELECT gia_ban ny, gia_tri_cong_no ktv, gia_du_phong dp FROM linh_kien WHERE ma_linh_kien = ?", ma)[0]; const n = { ...l, ...(o[ma] ?? {}) }; return item(ma, ma, { giaNY: n.ny, giaKTV: n.ktv, giaDuPhong: n.dp }); })]; await m.runGia88SyncWithState(env, db); };
await phieu("C1", "c1@t", [["Q1", 2], ["Q2", 1]], "Cho ke toan", "TN da duyet"); await m.khoaDonGiaPxk(db, "C1");
await phieu("C2", "c2@t", [["Q1", 2]], "Dang tao phieu", "TN da duyet"); chen("khoan_chuyen_tien", { phieu_xuat_kho_id: "C2", trang_thai: "Da duyet" }); // chua luu gia: luoi an toan tu luu
await phieu("C3", "c3@t", [["Q1", 2]], "Da chot xong don xuat", "TN da duyet"); await m.khoaDonGiaPxk(db, "C3");
await phieu("C4", "c4@t", [["Q1", 2]]);
await phieu("C5", "c5@t", [["Q1", 2, { gia_chot: 170000 }]], "Cho ke toan", "TN da duyet"); await m.khoaDonGiaPxk(db, "C5");
await giaQ({ Q1: { dp: 140000 } });
ok("chi gia du phong doi: don tinh gia KTV khong canh bao", () => assert.equal(q("SELECT COUNT(*) n FROM canh_bao_gia_lk WHERE ma_lk LIKE 'Q%'")[0].n, 0));
await giaQ({ Q1: { ny: 330000, ktv: 214000 } });
ok("phieu khoa chua chot: 1 canh bao / don, gia ap 200k -> 214k, tien phieu giu 600k", () => { const c = cb("C1", "mo"); assert.equal(c.length, 1); assert.deepEqual([c[0].dat_don_hang_id, c[0].gia_ap, c[0].gia_moi, c[0].ny_cu, c[0].ny_moi, c[0].nguoi_doi], ["C1-0", 200000, 214000, 300000, 330000, null]); assert.equal(P("C1").so_tien_can_chuyen, 600000); });
ok("Dang tao phieu + Ke toan da duyet tien: co canh bao", () => assert.equal(cb("C2", "mo").length, 1));
ok("phieu da chot / chua khoa / gia chot tay: khong canh bao", () => { for (const p of ["C3", "C4", "C5"]) assert.equal(cb(p).length, 0, p); });
const lay = (e, d) => goi(e, d, undefined, "GET");
r = await lay("kt@t", "/api/phieu-xuat-kho?trang_thai=CANH_BAO_GIA&page=1");
ok("loc danh sach: dung phieu, chenh gia moi 28.000", () => { const c = r.d.rows.filter((x) => x.id.startsWith("C")); assert.deepEqual(c.map((x) => x.id).sort(), ["C1", "C2"]); assert.equal(c[0].chenh_gia_moi, 28000); assert.equal(c[0].canh_bao_gia, 1); });
let sc = await lay("kt@t", "/api/phieu-xuat-kho/status-counts"); const tongLoc = r.d.total;
ok("so dem menu = so phieu loc ra", () => assert.equal(sc.d.counts.CANH_BAO_GIA, tongLoc));
const kt = await lay("c1@t", "/api/phieu-xuat-kho/C1/canh-bao-gia"), kt2 = await lay("c1@t", "/api/phieu-xuat-kho?trang_thai=CANH_BAO_GIA"), kt3 = await goi("c1@t", "/api/phieu-xuat-kho/C1/canh-bao-gia/da-xem", { ds: [{ id: 1, doi_luc: "x" }] }), kt4 = await lay("c1@t", "/api/phieu-xuat-kho/C1");
ok("KTV khong xem / bam duoc", () => { assert.equal(kt.ma, 403); assert.equal(kt2.d.rows.length, 0); assert.equal(kt3.ma, 403); assert.deepEqual(kt4.d.phieuXuatKho.canh_bao_gia_ds, []); });
const cu = cb("C1", "mo")[0];
sq.exec("UPDATE canh_bao_gia_lk SET doi_luc = '2026-12-27 00:00:00' WHERE phieu_xuat_kho_id = 'C1'");
r = await goi("kt@t", "/api/phieu-xuat-kho/C1/canh-bao-gia/da-xem", { ds: [{ id: cu.id, doi_luc: cu.doi_luc }] });
ok("gia doi tiep luc dang mo popup: bam Da xem khong lam mat canh bao moi", () => { assert.equal(r.d.da_xem, 0); assert.equal(cb("C1", "mo").length, 1); });
r = await goi("kt@t", "/api/phieu-xuat-kho/C1/canh-bao-gia/da-xem", { ds: [{ id: cu.id, doi_luc: "2026-12-27 00:00:00" }] });
ok("Da xem: ghi nguoi + gio, het nhan, tien khong doi, van xem lai duoc", () => { assert.equal(r.d.da_xem, 1); const c = cb("C1")[0]; assert.equal(c.trang_thai, "da_xem"); assert.equal(c.nguoi_xem, "kt@t"); assert.ok(c.xong_luc); assert.equal(P("C1").so_tien_can_chuyen, 600000); });
await giaQ({}); ok("chay lai khong doi gia: khong sinh them", () => assert.equal(cb("C1").length, 1));
await giaQ({ Q1: { ktv: 220000 } });
ok("doi gia tiep: da xem -> canh bao moi; dang mo -> sua dong cu", () => { assert.equal(cb("C1").length, 2); assert.equal(cb("C1", "mo")[0].gia_moi, 220000); assert.equal(cb("C2").length, 1); assert.equal(cb("C2")[0].gia_moi, 220000); });
await giaQ({ Q1: { ktv: 200000 } });
ok("gia quay ve gia da duyet: tu dong", () => { assert.equal(cb("C1", "mo").length, 0); assert.equal(cb("C2")[0].trang_thai, "dong"); });
await giaQ({ Q1: { ktv: 205000 } }); sq.exec("UPDATE phieu_xuat_kho SET trang_thai_hien_tai = 'Da chot xong don xuat' WHERE id = 'C1'");
ok("chot xong phieu: canh bao tu dong", () => assert.equal(cb("C1", "mo").length, 0));
sq.exec("UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'Cho KTV chuyen' WHERE id = 'C2'");
ok("Ke toan huy duyet tien: canh bao tu dong (phieu tinh lai gia moi)", () => assert.equal(cb("C2", "mo").length, 0));
console.log("7. Don lech danh muc + dong bo tay (phan 5)");
// Lech san: danh muc doi thang trong DB (nhu truoc khi co tinh nang / su co), khong qua duong tu dong.
await goi("ad@t", "/api/settings/don-lech-danh-muc/dong-bo", { mas: [...new Set(q("SELECT ma_linh_kien m FROM linh_kien").map((x) => x.m))] }); // don sach du lieu cua cac phan tren
const lech = async (e = "mh@t") => (await lay(e, "/api/settings/don-lech-danh-muc")).d.rows;
const sach = await lech(); ok("dong bo het -> danh sach rong", () => assert.deepEqual(sach, []));
for (const e of ["d1@t", "d2@t", "d3@t", "d4@t"]) chen("users", { email: e, ten: e, la_ktv_dvbh: 1, trang_thai_duyet: "Da duyet" });
chen("users", { email: "kho@t", ten: "Kho", la_kho: 1, trang_thai_duyet: "Da duyet" });
lkG("R1"); lkG("R2"); lk("R3", "R3 cu"); bo("R3", "R3 cu"); sq.exec("UPDATE dat_don_hang SET gia_de_xuat = 100000 WHERE ma_lk = 'R3'");
await phieu("D1", "d1@t", [["R1", 2]]); await phieu("D2", "d2@t", [["R1", 2]]); daChuyen("D2"); await phieu("D3", "d3@t", [["R1", 2]], "Cho ke toan", "TN da duyet"); await m.khoaDonGiaPxk(db, "D3");
await phieu("D4", "d4@t", [["R1", 2]], "Da chot xong don xuat", "TN da duyet"); await m.khoaDonGiaPxk(db, "D4");
sq.exec("UPDATE linh_kien SET gia_ban = 330000, gia_tri_cong_no = 214000 WHERE ma_linh_kien = 'R1'; UPDATE linh_kien SET ten_linh_kien = 'R3 moi' WHERE ma_linh_kien = 'R3'");
const ds5 = await lech();
ok("danh sach: dung 2 ma, dung so don / phieu / giu nguyen", () => { assert.deepEqual(ds5.map((x) => x.ma).sort(), ["R1", "R3"]); const a = ds5.find((x) => x.ma === "R1"), b = ds5.find((x) => x.ma === "R3");
  assert.deepEqual([a.don_ten, a.don_gia, a.don_doi, a.phieu_tinh_lai, a.phieu_khoa, a.giu, a.gia_cu_max, a.gia.ny], [0, 2, 2, 2, 1, 2, 300000, 330000]); assert.deepEqual([b.don_ten, b.ticket, b.don_gia, b.giu, b.ten_cu, b.ten_moi], [DOI.length, 1, 0, GIU.length, "R3 cu", "R3 moi"]); });
const quyen = [(await lay("kt@t", "/api/settings/don-lech-danh-muc")).ma, (await lay("kho@t", "/api/settings/don-lech-danh-muc")).ma, (await lay("d1@t", "/api/settings/don-lech-danh-muc")).ma, (await goi("kt@t", "/api/settings/don-lech-danh-muc/dong-bo", { mas: ["R1"] })).ma, (await goi("kho@t", "/api/settings/don-lech-danh-muc/dong-bo", { mas: ["R1"] })).ma];
ok("quyen: Ke toan, Kho xem; KTV khong; Ke toan, Kho khong bam duoc", () => assert.deepEqual(quyen, [200, 200, 403, 403, 403]));
const xt = (await goi("mh@t", "/api/settings/don-lech-danh-muc/xem-truoc", { mas: ["R1", "R3"] })).d;
ok("xem truoc: 2 phieu 400k -> 428k, D2 bo sung 28.000, D3 chi canh bao; khong ghi gi", () => { assert.deepEqual(xt.phieu_doi_tien.map((p) => [p.id, p.tien_cu, p.tien_moi, p.bo_sung]).sort(), [["D1", 400000, 428000, 0], ["D2", 400000, 428000, 28000]]); assert.deepEqual(xt.canh_bao.map((p) => [p.id, p.so_don, p.chenh]), [["D3", 1, 28000]]); assert.equal(P("D1").so_tien_can_chuyen, 400000); assert.equal(cb("D3").length, 0); });
let k5 = (await goi("mh@t", "/api/settings/don-lech-danh-muc/dong-bo", { mas: ["R1", "R3"] })).d;
ok("dong bo: ket qua khop xem truoc", () => { assert.deepEqual([k5.ma, k5.ticket, k5.phieu_doi_tien, k5.bao_ktv, k5.canh_bao, k5.ktv_cho], [2, 1, 2, 1, 1, 0]); dung("R3", "R3 moi", "R3 cu"); for (const p of ["D1", "D2"]) assert.equal(P(p).so_tien_can_chuyen, 428000); assert.equal(P("D2").trang_thai_chuyen_tien, "Cho KTV chuyen"); assert.match(JSON.stringify(tb("d2@t")), /bổ sung 28\.000đ/); assert.equal(P("D3").so_tien_can_chuyen, 400000); assert.equal(cb("D3", "mo").length, 1); assert.equal(P("D4").so_tien_can_chuyen, 400000); assert.equal(cb("D4").length, 0); });
ok("Lich su ma ghi nguoi bam", () => { assert.equal(log("R1", "Dong bo gia don").at(-1).nguoi_thuc_hien, "mh@t"); assert.equal(log("R3", "Dong bo ten don").at(-1).nguoi_thuc_hien, "mh@t"); });
const nl = q("SELECT COUNT(*) n FROM linh_kien_log")[0].n; k5 = (await goi("mh@t", "/api/settings/don-lech-danh-muc/dong-bo", { mas: ["R1", "R3"] })).d; const sau5 = await lech();
ok("chay lai lan 2: 0 don, khong ghi them", () => { assert.equal(k5.don, 0); assert.deepEqual(sau5, []); assert.equal(q("SELECT COUNT(*) n FROM linh_kien_log")[0].n, nl); });
const c3 = cb("D3", "mo")[0]; await goi("kt@t", "/api/phieu-xuat-kho/D3/canh-bao-gia/da-xem", { ds: [{ id: c3.id, doi_luc: c3.doi_luc }] }); const sau6 = await lech();
ok("Ke toan da xem -> khong hien lai la lech", () => assert.deepEqual(sau6, []));
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`\nDAT ${dem} kiem tra`); process.exit(0);
