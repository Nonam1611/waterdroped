# 06 — Kiểm Toán Bảo Mật & Quyền Truy Cập (A0.5)

- **Trạng thái chung mục Bảo mật**: `PASS` (đối với rò rỉ khóa bí mật & phân quyền cơ bản) / `CONDITIONAL` (cần tách Capability riêng cho Android, xử lý luồng Google OAuth cho Mobile và cấu hình CORS cho AI proxy).

---

## 1. Bí mật, API Keys & Bundle Frontend

| Hạng mục | Kết quả kiểm tra thực tế | Trạng thái |
|---|---|---|
| **Server-side Secrets** | `OPENROUTER_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_CRON_SECRET`, `LOVABLE_CRON_SECRET_PREVIOUS` chỉ dùng trong `process.env` phía server (`src/lib/water-ai.functions.ts`). Không xuất hiện trong `dist-desktop/`. | `PASS` |
| **Client Env Vars** | Chỉ có `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_STILLWATER_AI_API_URL` (đều là khóa/endpoint công khai phía client). | `PASS` |
| **Hardcoded Secrets** | Đã quét toàn bộ `src/` và `src-tauri/`: không chứa API key hay token hardcode. | `PASS` |
| **`.env.example`** | Đầy đủ biến môi trường, không chứa giá trị bí mật thật. | `PASS` |

---

## 2. Xác thực, OAuth & CORS

| Hạng mục | Phân tích rủi ro trên Android | Trạng thái |
|---|---|---|
| **Google OAuth (`lovable.auth.signInWithOAuth`)** | `src/routes/auth.tsx:50` truyền `redirect_uri: window.location.origin` (`http://tauri.localhost` trên Android). Google chặn đăng nhập OAuth từ WebView nhúng (`disallowed_useragent`) và từ chối origin `tauri.localhost`. Nếu cần đăng nhập Google trên Android, bắt buộc dùng **Chrome Custom Tabs + Deep Link (`stillwater://auth/callback`)** hoặc tạm ẩn nút Google trên bản Android và chỉ dùng Email/Mật khẩu hoặc chế độ cục bộ. | `FAIL` (nếu bật Google OAuth trên APK) / `CONDITIONAL` |
| **Lưu phiên Supabase (`localStorage`)** | `previewAuthStorage.ts` chỉ kích hoạt trên domain Lovable Preview; trên Android/Desktop sẽ lưu JWT Supabase vào `localStorage` của WebView. Chấp nhận được cho dữ liệu preset không nhạy cảm; cần giữ CSP chặt để ngăn XSS đọc token. | `CONDITIONAL` |
| **CORS với AI Proxy (`VITE_STILLWATER_AI_API_URL`)** | `water-ai.desktop.ts:18` gọi `POST` tới `VITE_STILLWATER_AI_API_URL` từ WebView có header `Origin: http://tauri.localhost` (hoặc `https://tauri.localhost` tùy cấu hình `useHttpsScheme`). Server proxy AI phải cho phép origin này trong CORS và chạy qua HTTPS. | `CONDITIONAL` |
| **Link ảnh/video người dùng nhập (`http://` vs `https://`)** | `src/routes/index.tsx:481` cho phép nhập cả `http://` và `https://`. Trên Android 9+ (API 28+), cấu hình mặc định chặn cleartext `http://` (`usesCleartextTraffic="false"`), nên link `http://` sẽ bị WebView từ chối (an toàn hơn, nhưng UI nên báo rõ chỉ hỗ trợ `https://` trên Android). | `CONDITIONAL` |

---

## 3. Tauri Capabilities, Filesystem & CSP

| Hạng mục | Chi tiết kiểm tra (`src-tauri/capabilities/default.json` & `tauri.conf.json`) | Trạng thái |
|---|---|---|
| **Phạm vi Filesystem** | Quyền `fs:allow-read-file`, `fs:allow-write-file`, `fs:allow-mkdir` bị giới hạn chặt trong `{ "path": "$APPDATA/**" }`. Không mở quyền đọc/ghi toàn bộ bộ nhớ ngoài. | `PASS` |
| **External Link Opener** | `opener:allow-open-url` giới hạn chỉ `{ "url": "https://**" }`, đồng thời `desktop-bridge.ts:42` kiểm tra `parsed.protocol === "https:"`, chặn hoàn toàn `javascript:`, `file://`, `intent://`. | `PASS` |
| **Tách Capabilities Desktop vs Android** | `capabilities/default.json` hiện trỏ schema desktop (`../gen/schemas/desktop-schema.json`) và cấp các quyền desktop (`core:window:allow-set-fullscreen`, `core:window:allow-set-size`, `updater:default`). Cần tách rõ `platforms` hoặc tạo `capabilities/mobile.json` riêng cho Android ở Phase A1. | `FAIL` (Blocker A1) |
| **Content Security Policy (CSP)** | `tauri.conf.json:27` cấu hình `connect-src 'self' https: wss:`, `img-src 'self' data: blob: https: asset: https://asset.localhost`. Có `script-src 'self' 'unsafe-inline'` (nên kiểm tra bỏ `'unsafe-inline'` ở `script-src` nếu bản build Vite không cần inline script). | `CONDITIONAL` |
| **Kiểm toán phụ thuộc (`npm audit`)** | Chạy `npm audit --omit=dev`: `0 critical`, `2 high` (`vite` dev-server middleware — không có trong bản chạy WebView APK; `zod` memory issue — đã chặn `maxLength=500` ở input). | `PASS` |
