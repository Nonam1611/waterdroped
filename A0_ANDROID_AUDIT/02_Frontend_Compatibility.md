# 02 — Kiểm Toán Tương Thích Frontend (A0.1)

| ID | Hạng mục | Tiêu chí kiểm tra | Kết quả |
|---|---|---|---|
| **FE-01** | Framework | React `19.2.0`, Vite `8.1.5`, TanStack Router `1.170.41` | `PASS` |
| **FE-02** | Build system | `npm run build:desktop` (`vite.desktop.config.ts`) tạo SPA tĩnh `dist-desktop` | `PASS` |
| **FE-03** | Routing | Điều hướng `/` và `/auth`, Error/404 boundary | `CONDITIONAL` |
| **FE-04** | Responsive | Màn hình nhỏ (`360px–430px`), tai thỏ/safe-area, thanh điều hướng Android | `CONDITIONAL` |
| **FE-05** | Touch | Pointer events, `touch-action`, hover phụ thuộc, bàn phím ảo | `CONDITIONAL` |
| **FE-06** | Dependencies | Tương thích Android System WebView & phân tách Desktop/Mobile | `CONDITIONAL` |

---

## Chi tiết từng hạng mục

### FE-01 & FE-02 — Framework & Build System (`PASS`)
- Entrypoint desktop (`desktop.html` + `src/desktop-entry.tsx`) dựng thuần client-side React 19, không gọi SSR hay Node API trong runtime.
- Plugin `stillwater-desktop-overrides` trong `vite.desktop.config.ts` thay thế `@tanstack/react-start` và `@/lib/water-ai.functions` bằng shim client an toàn.
- Target biên dịch JS trong `vite.desktop.config.ts:59` là `["es2021", "chrome105", "safari15"]` — tương thích tốt với Android System WebView (Chromium 105+ trở lên).

### FE-03 — Routing (`CONDITIONAL`)
- Ứng dụng chỉ có 2 route trong `src/routeTree.gen.ts`: `/` (`src/routes/index.tsx`) và `/auth` (`src/routes/auth.tsx`), đều khai báo `ssr: false`.
- **Rủi ro trên Android WebView**:
  1. `router.tsx` dùng Browser History mặc định (`/`, `/auth`). Trên Tauri Android (`http://tauri.localhost` hoặc `https://tauri.localhost`), việc reload trực tiếp hoặc back/forward từ `/auth` cần đảm bảo asset server fallback về `index.html` (Tauri asset resolver xử lý SPA fallback, nhưng cần kiểm thử thực tế ở A1).
  2. `src/routes/index.tsx:251-256` gọi `window.history.replaceState(null, "", u)` để gắn `?bg=...`. Khi URL nền quá dài hoặc có `blob:`, logic `applyUrl("")` đã được gọi kịp thời nhưng cần kiểm thử khi WebView khôi phục trạng thái.

### FE-04 — Responsive & Giao diện Mobile (`CONDITIONAL`)
- `src/styles.css` đã dùng `100svh` (tốt cho thanh địa chỉ động) và có breakpoint `@media (max-width: 600px)` và `@media (max-width: 390px)`.
- **Các lỗi bố cục cần xử lý ở A1–A2**:
  1. **Thiếu Safe-Area (tai thỏ, camera đục lỗ, thanh cử chỉ Android)**: `desktop.html:5` chỉ có `width=device-width, initial-scale=1.0` (thiếu `viewport-fit=cover`). Các nút góc trên (`water-hide-toggle`, `water-sound-toggle`, `water-scenes-panel`, `water-bg-panel`, `water-account`) và `.water-header` / `.water-bottom` dùng tọa độ cố định (`top: 5.5rem`, `bottom: 0`) mà chưa cộng `env(safe-area-inset-*)`, có nguy cơ bị đè bởi thanh trạng thái hoặc thanh điều hướng cử chỉ Android.
  2. **Va chạm chiều ngang khi mở bảng Physics/Trang trí trên điện thoại 360px**: Ở màn hình `< 600px`, `.water-bottom` đặt `.water-instruction` (`max-width: calc(100vw - 195px)`) nằm cạnh `.water-tools`. Khi người dùng mở `.water-physics` (`width: min(340px, calc(100vw - 52px))`), hộp công cụ mở rộng có thể đẩy hoặc che chữ `"Touch the water."`.
  3. **Hiển thị nhầm điều khiển Desktop trên Android**: `src/routes/index.tsx:178` dùng `isTauri()` để bật `desktopMode = true`. Vì Tauri Android cũng có `window.__TAURI_INTERNALS__`, app hiện sẽ hiển thị cả cụm `DESKTOP CONTROLS` (`Toàn màn hình`, `Cập nhật`) và **tự động chạy `checkDesktopUpdate()` sau 3 giây khi mở app** (`index.tsx:353-362`), dù plugin updater không tồn tại trên Android!

### FE-05 — Touch & Tương tác cảm ứng (`CONDITIONAL`)
- **Điểm tốt**:
  - `WaterSurface.tsx` sử dụng `PointerEvent` (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) kết hợp `canvas.setPointerCapture(event.pointerId)` và CSS `touch-action: none` — hỗ trợ đa điểm (multi-touch) chạm/vuốt/giữ tạo xoáy nước tự nhiên trên màn hình cảm ứng Android.
  - `.water-tools` đặt `pointer-events: none` cho vùng trống và `pointer-events: auto` cho từng nút/input để người dùng vẫn chạm được vào mặt nước phía sau.
- **Vấn đề cần điều chỉnh**:
  1. **Sticky hover**: `src/styles.css:87` dùng `.water-button:hover` làm nút giữ trạng thái sáng/dịch lên `-1px` sau khi chạm trên WebView cảm ứng; nên bọc trong `@media (hover: hover)`.
  2. **Đóng menu/panel**: Các menu nổi (`bgOpen`, `sceneOpen`, `decorOpen`, `physOpen`, `AccountPanel`) không tự đóng khi chạm ra vùng mặt nước hoặc khi nhấn nút Back Android.
  3. **Bàn phím ảo (IME)**: Khi chạm vào ô nhập prompt AI hoặc link ảnh nền, bàn phím Android đẩy viewport `100svh` co lại, kích hoạt `ResizeObserver` làm đổi kích thước WebGL buffer liên tục và có thể che ô nhập liệu nếu không cuộn vào vùng nhìn thấy.

### FE-06 — Dependencies (`CONDITIONAL`)
- Toàn bộ thư viện UI/tiện ích (`lucide-react`, `@radix-ui/*`, `gifenc`, `zod`, `clsx`, `tailwind-merge`, `@tanstack/react-query`, `@tanstack/react-router`) là pure JS/TS, tương thích WebView Android.
- **Các gói cần kiểm soát**:
  - `@tauri-apps/plugin-updater` và `@tauri-apps/plugin-process`: chỉ dành cho Desktop, cần chặn gọi động trên Android (`isDesktop()` thay vì `isTauri()`).
  - `@lovable.dev/cloud-auth-js`: phụ thuộc popup/redirect trình duyệt web, không tương thích trực tiếp với luồng OAuth gốc trong Android WebView (chi tiết ở Báo cáo 05 & 06).
