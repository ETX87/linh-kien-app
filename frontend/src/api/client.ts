import { t } from "../i18n";

const BASE = "/api";

export class ApiError extends Error {
  status: number;
  code?: string;
  detail?: string;
  // Body JSON loi day du (vd QUA_SO_ANH_NGAY kem `han_muc`) - doc them truong rieng ngoai error/message.
  body?: Record<string, unknown>;
  constructor(status: number, code?: string, detail?: string, body?: Record<string, unknown>) {
    super(code ?? `HTTP_${status}`);
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.body = body;
  }
}

// TAI ANH (2026-12-26, KTV bao "chỉ báo đang tải mãi"): fetch() khong co han cho va khong bao tien do -> mang di dong nghen giua chung
// la nut "Đang tải..." treo vinh vien, KTV khong bam duoc gi. Dung XHR: dung khi KHONG nhich them byte nao trong 30s (mang cham nhung con chay
// thi van cho), tu gui lai 1 lan (server chua nhan du anh nen khong mat luot trong han muc ngay). Gui xong ma server im 75s -> bao loi, KHONG
// gui lai (co the anh da len). 75s > tong han cho Drive o backend lib/googleDrive.ts (15 + 35 + 15) - doi 1 ben thi xem ben kia.
const DOC_ANH_MS = 30_000;
const DUNG_IM_MS = 30_000;
const CHO_TRA_LOI_MS = 75_000;

const loiMang = () => new ApiError(0, "LOI_MANG_TAI_ANH", t("mạng yếu, ảnh chưa gửi được. Kiểm tra mạng (đổi Wi-Fi / 4G) rồi chọn lại ảnh."));
const loiTraLoi = () => new ApiError(0, "MAY_CHU_KHONG_TRA_LOI", t("máy chủ chưa trả lời. Chờ 1 phút rồi chọn lại ảnh."));

function docAnh(anh: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const loi = () => reject(new ApiError(0, "KHONG_DOC_DUOC_ANH", t("không đọc được ảnh trên máy. Mở ảnh trong thư viện cho tải về đủ, hoặc chụp màn hình ảnh đó rồi chọn lại.")));
    const h = setTimeout(loi, DOC_ANH_MS);
    anh.arrayBuffer().then(resolve, loi).finally(() => clearTimeout(h));
  });
}

function guiAnh<T>(path: string, bytes: ArrayBuffer, contentType: string, onTienDo?: (phanTram: number) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const x = new XMLHttpRequest();
    let daGuiHet = false;
    let h: ReturnType<typeof setTimeout>;
    const hen = (ms: number) => {
      clearTimeout(h);
      h = setTimeout(() => {
        reject(daGuiHet ? loiTraLoi() : loiMang()); // truoc abort(): abort goi onerror/onabort ngay
        x.abort();
      }, ms);
    };
    x.open("POST", `${BASE}${path}`);
    x.withCredentials = true;
    x.setRequestHeader("Content-Type", contentType);
    let daGui = -1;
    x.upload.onprogress = (e) => {
      if (daGuiHet || e.loaded <= daGui) return;
      daGui = e.loaded;
      hen(DUNG_IM_MS);
      if (e.lengthComputable && e.total > 0) onTienDo?.(Math.min(99, Math.floor((e.loaded / e.total) * 100)));
    };
    x.upload.onload = () => {
      daGuiHet = true;
      hen(CHO_TRA_LOI_MS);
    };
    x.onerror = () => {
      clearTimeout(h);
      reject(daGuiHet ? loiTraLoi() : loiMang());
    };
    x.onload = () => {
      clearTimeout(h);
      let body: Record<string, unknown> | undefined;
      try {
        const v = JSON.parse(x.responseText);
        if (v && typeof v === "object") body = v;
      } catch {
        /* body khong phai JSON */
      }
      if (x.status === 401) {
        window.location.href = "/api/auth/login";
        reject(new ApiError(401, "UNAUTHENTICATED"));
      } else if (x.status >= 200 && x.status < 300 && body) resolve(body as T);
      else reject(new ApiError(x.status, body?.error as string | undefined, typeof body?.message === "string" ? body.message : undefined, body));
    };
    hen(DUNG_IM_MS);
    x.send(bytes);
  });
}

async function taiAnhLen<T>(path: string, anh: Blob, contentType: string, onTienDo?: (phanTram: number) => void): Promise<T> {
  const bytes = await docAnh(anh);
  try {
    return await guiAnh<T>(path, bytes, contentType, onTienDo);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== "LOI_MANG_TAI_ANH") throw err;
    onTienDo?.(0);
    return guiAnh<T>(path, bytes, contentType, onTienDo);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormBody = init?.body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    ...init,
    headers: isFormBody ? init?.headers : { "Content-Type": "application/json", ...init?.headers },
  });

  if (res.status === 401) {
    window.location.href = "/api/auth/login";
    throw new ApiError(401, "UNAUTHENTICATED");
  }

  if (!res.ok) {
    let code: string | undefined;
    let detail: string | undefined;
    let errBody: Record<string, unknown> | undefined;
    try {
      const body = await res.json();
      if (body && typeof body === "object") errBody = body;
      code = body.error;
      // "message" - vai backend tra them mo ta cu the (vd NO_ROWS_PARSED cua importNapGas.ts,
      // FETCH_FAILED cua cac route sync-sheet) - uu tien hien noi dung nay hon ma loi tho trong
      // describeError() ben duoi, giup nguoi dung hieu ngay can sua gi thay vi chi thay 1 ma loi.
      if (typeof body.message === "string") detail = body.message;
    } catch {
      /* body khong phai JSON */
    }
    throw new ApiError(res.status, code, detail, errBody);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: "PUT", body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  postForm: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", body: form }),
  // Upload binary tho (vd anh) voi Content-Type la mime that (khong phai multipart/form-data) - xem
  // POST /phieu-xuat-kho/:id/anh-bien-ban (backend doc truc tiep qua c.req.arrayBuffer()). Co han cho + tu gui lai, xem taiAnhLen().
  postBinary: <T>(path: string, anh: Blob, contentType: string, onTienDo?: (phanTram: number) => void) => taiAnhLen<T>(path, anh, contentType, onTienDo),
};

export function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : "";
}
