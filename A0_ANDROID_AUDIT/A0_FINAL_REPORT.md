# A0_FINAL_REPORT — Báo Cáo Tổng Hợp Kiểm Toán Tương Thích Android (Phase A0)

- **Dự án**: **Stillwater** (`app.stillwater.desktop` v1.0.0 — từ repository `Nonam1611/waterdroped`)
- **Phạm vi Phase A0**: Khảo sát toàn diện khả năng chuyển đổi sang ứng dụng Android (APK / AAB) bằng **Tauri 2**, **không thay đổi bất kỳ dòng mã production nào**.
- **Kết luận tổng thể**: **CONDITIONAL PASS (Đạt điều kiện để chuyển sang Phase A1 sau khi xử lý các Blocker đã định danh)**.

---

## 1. Xác nhận đạt tiêu chí A0 Acceptance Criteria

- [x] **Xác định chính xác framework**: React `19.2.0` + Vite `8.1.5` + TanStack Router `1.170.41` + Tailwind CSS `4.2.1` + Tauri `2.x` (bản tĩnh `vite.desktop.config.ts` tạo `dist-desktop` tách hoàn toàn khỏi SSR TanStack Start).
- [x] **Xác định build configuration**: `npm run build:desktop` (`dist-desktop/` ~`2.9 MB`), Rust crate `stillwater_lib` với `#[cfg_attr(mobile, tauri::mobile_entry_point)]`, đã có `icons/android/`, chưa chạy `npx tauri android init`.
- [x] **Xác định toàn bộ thư viện 2D/3D**: Không dùng Three.js, KaTeX/MathJax, Web Workers hay WASM. Toàn bộ mô phỏng dùng **WebGL 1 + GLSL ES 1.00 Fragment Shader** (`WaterSurface.tsx`), **Canvas 2D** (`DecorLayer.tsx` + `gifenc` trong `record-gif.ts`) và **Web Audio API** (`water-audio.ts`).
- [x] **Phân loại chức năng Online/Offline**: Mô phỏng nước, bối cảnh, vật lý, trang trí, cá, âm thanh, xuất GIF, lưu/nạp JSON và chọn file nội bộ chạy **100% Offline**; AI tạo mặt nước (`VITE_STILLWATER_AI_API_URL`), link nền URL và tài khoản Supabase cần **Internet**.
- [x] **Kiểm tra Authentication & API**: Không lộ khóa bí mật trong bundle client; `supabase` chạy fallback an toàn khi thiếu env; **Google OAuth hiện tại không dùng được trên WebView Android** (cần Custom Tabs + Deep Link hoặc tắt nút Google trên mobile).
- [x] **Kiểm tra khả năng sử dụng native plugins**: `fs`, `dialog`, `clipboard-manager`, `notification`, `opener` hỗ trợ Android Tauri 2; `updater` đã được loại khỏi Android ở `Cargo.toml` nhưng **vẫn bị gọi ở Frontend và Menu desktop trong Rust chưa được bọc `#[cfg(desktop)]`**.
- [x] **Xác định rủi ro tương thích**: Đã lập danh sách đầy đủ theo 7 nhóm A0.1–A0.7.
- [x] **Có báo cáo đề xuất cấu hình Android**: Đã đề xuất SDK (`minSdkVersion 24`, `targetSdkVersion 34/35`), kiến trúc ABI (`aarch64` / `armv7`), định dạng APK/AAB và CI/CD trên GitHub Actions `ubuntu-latest`.
- [x] **Có kế hoạch xử lý các lỗi Blocker**: Chi tiết tại Mục 3 bên dưới.

---

## 2. Bảng tổng hợp trạng thái theo từng hạng mục

| Nhóm kiểm toán | Hạng mục chính | Trạng thái | Báo cáo chi tiết |
|---|---|---|---|
| **A0.1 Frontend** | Framework & Build SPA tĩnh (`FE-01`, `FE-02`) | `PASS` | `02_Frontend_Compatibility.md` |
| **A0.1 Frontend** | Routing, Responsive/Safe-Area, Touch, Dependencies (`FE-03`–`FE-06`) | `CONDITIONAL` | `02_Frontend_Compatibility.md` |
| **A0.2 Scientific Rendering** | Three.js (`SR-03`), Math (`SR-06`), WASM (`SR-08`) | `PASS` (N/A) | `03_Scientific_Rendering.md` |
| **A0.2 Scientific Rendering** | Canvas 2D (`SR-01`), WebGL (`SR-02`), Shader (`SR-04`), Animation (`SR-05`), Main-thread GIF (`SR-07`) | `CONDITIONAL` | `03_Scientific_Rendering.md` |
| **A0.3 Offline** | Tài nguyên cục bộ, State AppData, phân loại Online/Offline | `PASS` / `CONDITIONAL` | `04_Offline_Readiness.md` |
| **A0.4 Android Native** | Notifications | `PASS` | `05_Android_Native.md` |
| **A0.4 Android Native** | Storage/SAF Dialog, Orientation, App Lifecycle | `CONDITIONAL` | `05_Android_Native.md` |
| **A0.4 Android Native** | Desktop-only Rust Menu/Window APIs & Android Back Button | `FAIL` | `05_Android_Native.md` |
| **A0.5 Security** | Secrets, Scope `$APPDATA/**`, HTTPS Opener, `npm audit` | `PASS` | `06_Security_Audit.md` |
| **A0.5 Security** | Tách Capabilities Desktop/Mobile, CSP, CORS AI Proxy | `CONDITIONAL` / `FAIL` | `06_Security_Audit.md` |
| **A0.6 Build** | Hỗ trợ Debug APK / Release APK / AAB & khởi tạo `gen/android` | `CONDITIONAL` | `01_Project_Architecture.md` |
| **A0.7 Performance** | Startup, RAM, FPS 2D/WebGL, Pin, Crash thực địa trên máy Android | `NOT TESTED` | `07_Performance_Risks.md` |

---

## 3. Danh sách Blocker & Kế hoạch xử lý trước khi tạo APK

### Nhóm 1 — Blocker biên dịch & khởi chạy (Bắt buộc xử lý ở Phase A1)
1. **Khởi tạo Android project & CI/CD runner**:
   - Chạy `npx tauri android init` (hoặc tạo qua workflow CI `ubuntu-latest` cài JDK 17 + Android SDK/NDK + `aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`) để sinh `src-tauri/gen/android/`.
2. **Bọc code Desktop-only trong `src-tauri/src/lib.rs`**:
   - Đưa `build_app_menu`, `app.set_menu(menu)`, `on_menu_event` (`set_fullscreen`, `set_size`, `center`), và `WindowEvent::CloseRequested` vào trong `#[cfg(desktop)]` để không gây lỗi biên dịch/chạy trên target Android.
3. **Tách `src-tauri/capabilities/` theo nền tảng**:
   - Giới hạn các quyền cửa sổ/updater/process chỉ cho `["linux", "macOS", "windows"]`, và tạo capability tối thiểu dành riêng cho `"android"` (`core:default`, `dialog`, `fs` trong `$APPDATA/**`, `clipboard-manager`, `notification`, `opener`).
4. **Phân biệt Desktop vs Mobile ở Frontend (`src/lib/desktop-bridge.ts` & `src/routes/index.tsx`)**:
   - Không dựa vào mỗi `isTauri()` để bật `desktopMode` (vì Android cũng trả về `true`). Cần kiểm tra `isTauriDesktop()` để **tắt auto-check `@tauri-apps/plugin-updater`** và ẩn nút Desktop Fullscreen/Update trên Android.

### Nhóm 2 — Rủi ro nghiêm trọng về Đồ họa, Cảm ứng & Dữ liệu (Xử lý ở Phase A2–A3)
5. **Phục hồi WebGL Context & Shader fallback (`WaterSurface.tsx`)**:
   - Thêm listener `webglcontextlost` / `webglcontextrestored` khi chuyển app nền.
   - Bổ sung kiểm tra `HIGH_FLOAT` để fallback `mediump float` nếu GPU cũ không hỗ trợ `highp` fragment.
   - Tinh chỉnh `detectCapability()` (`device-capability.ts`) để nhận diện đúng thiết bị di động (tránh `deviceMemory ?? 8` gây đẩy máy yếu lên cấu hình cao).
6. **Đồng bộ Canvas 2D & Audio với vòng đời Android (`DecorLayer.tsx`, `water-audio.ts`)**:
   - Dừng `rAF` của `DecorLayer` và `ctx.suspend()` của `AudioContext` khi `document.hidden === true`.
   - Tính bước nhảy đàn cá theo `deltaTime` để không chạy quá tốc độ trên màn 90Hz/120Hz.
   - Lưu snapshot ngay khi `visibilitychange` / `pagehide` thay vì chỉ đợi `stillwater:before-close`.
7. **An toàn RAM khi chọn Video nền (`desktop-bridge.ts`)**:
   - Tránh nạp toàn bộ video lớn vào `Uint8Array` bằng `readFile()` gây OOM; giới hạn kích thước file hoặc chuyển sang phát từ đường dẫn an toàn.
8. **Giao diện Mobile, Safe-area & Android Back Button (`styles.css`, `desktop.html`, `index.tsx`)**:
   - Thêm `viewport-fit=cover` và `env(safe-area-inset-*)` để tránh tai thỏ/thanh cử chỉ Android.
   - Sửa va chạm chiều ngang của `.water-physics` trên màn hình `360px`, bọc `:hover` trong `@media (hover: hover)`, và xử lý nút Back Android để đóng modal/drawer trước khi thoát app.
9. **Google OAuth trên Android (`auth.tsx`)**:
   - Trên bản Android, tạm ẩn nút `"Tiếp tục với Google"` (hoặc chuyển sang Custom Tabs + Deep Link `stillwater://` ở phase riêng) để tránh lỗi Google chặn WebView nhúng (`disallowed_useragent`).

---

## 4. Đề xuất cấu hình Phase A1 tiếp theo

- **Tên app**: `Stillwater` (`app.stillwater.desktop`)
- **Android SDK đề xuất**: `minSdkVersion = 24` (Android 7.0), `targetSdkVersion = 34/35`
- **Kiến trúc build CI/CD**: GitHub Actions `ubuntu-latest` sinh đồng thời:
  - `app-universal-debug.apk` (test nội bộ trên nhánh chính)
  - `arm64-v8a` / `universal` `.apk` và `.aab` (khi gắn tag phát hành `v*.*.*`)
- **Định hướng Phase A1**: Chỉ xử lý **Nhóm 1 (Blocker)** để build thành công APK Debug đầu tiên chạy được trên thiết bị/emulator Android, sau đó tiến hành đo thực tế các chỉ số `A0.7` trước khi tối ưu ở A2–A3.
