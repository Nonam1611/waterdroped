# 01 — Kiến Trúc Dự Án & Tương Thích Build Android (A0.1 / A0.6)

- **Ứng dụng thực tế**: **Stillwater** (tên package trong `package.json`: `tanstack_start_ts`; định danh Tauri: `app.stillwater.desktop`, phiên bản `1.0.0`).
- **Trạng thái chung mục Kiến trúc & Build**: `CONDITIONAL` (Kiến trúc Dual-build SPA tĩnh đã sẵn sàng cho Desktop, cần bổ sung Android target, tách capability & guard code desktop-only trong Rust/Frontend trước khi build APK/AAB).

---

## 1. Cấu trúc mã nguồn hiện tại

```text
waterdroped/
├── src/
│   ├── desktop-entry.tsx              # Entrypoint SPA tĩnh cho Tauri (không SSR)
│   ├── router.tsx                     # TanStack Router instance
│   ├── routeTree.gen.ts               # Chỉ có 2 route: "/" và "/auth"
│   ├── routes/
│   │   ├── __root.tsx                 # Root shell, head meta, error/404 boundaries
│   │   ├── index.tsx                  # Màn hình chính mô phỏng mặt nước + toolbar + Desktop modal
│   │   └── auth.tsx                   # Đăng nhập Email/Password + Google OAuth (Supabase/Lovable)
│   ├── components/
│   │   ├── WaterSurface.tsx           # Engine WebGL 1 + GLSL fragment shader (32 ripples, splash, vortex, flow, glow, stream)
│   │   ├── DecorLayer.tsx             # Canvas 2D overlay (cát, sao biển, san hô, rong rêu, đàn cá Koi)
│   │   ├── AccountPanel.tsx           # Panel tài khoản Supabase (lưu/tải favorite_params & favorite_bg)
│   │   ├── DesktopUpdateModal.tsx     # Modal Auto-Updater (chỉ dùng cho Desktop)
│   │   └── ui/button.tsx              # Radix Slot + CVA button variants
│   ├── lib/
│   │   ├── desktop-bridge.ts          # Cầu nối Tauri 2 (fs, dialog, clipboard, notification, opener, updater, process)
│   │   ├── device-capability.ts       # Phân loại thiết bị (low/mid/high), giới hạn DPR (<= 2.2 MP) & số cá
│   │   ├── graphics-diagnostics.ts    # Tự kiểm tra WebGL1/2, highp float, MaxTextureSize, Canvas2D, AudioContext
│   │   ├── record-gif.ts              # Xuất GIF 5s qua gifenc trên offscreen Canvas 2D
│   │   ├── water-audio.ts             # Tổng hợp âm thanh nước/mưa/giọt nước bằng Web Audio API
│   │   ├── water-params.ts            # Kiểu dữ liệu & sanitize thông số vật lý nước
│   │   ├── water-scenes.ts            # 3 bối cảnh định sẵn (Hồ Koi, Rạn san hô, Hồ trăng)
│   │   ├── water-ai.functions.ts      # Server Function (TanStack Start + OpenRouter AI SDK) — chỉ dùng trên Web SSR
│   │   ├── water-ai.desktop.ts        # Shim client gọi HTTPS proxy (VITE_STILLWATER_AI_API_URL) cho Tauri
│   │   └── tanstack-start.desktop.ts  # Shim useServerFn cho static SPA build
│   ├── integrations/
│   │   ├── supabase/                  # Client Supabase + mock fallback khi thiếu env + previewAuthStorage
│   │   └── lovable/                   # Wrapper OAuth (@lovable.dev/cloud-auth-js)
│   ├── server.ts / start.ts           # TanStack Start SSR entry & CSRF middleware (Web only)
│   └── styles.css                     # Tailwind CSS v4 + layout water-app
├── src-tauri/
│   ├── Cargo.toml                     # Tauri 2 + 6 plugin đa nền tảng + updater (đã cfg desktop)
│   ├── tauri.conf.json                # frontendDist: "../dist-desktop", CSP, bundle config
│   ├── capabilities/default.json      # Quyền desktop-schema (chưa tách platform desktop/mobile)
│   ├── icons/android/                 # Đã có sẵn mipmap icons cho Android (tạo bởi tauri icon)
│   └── src/
│       ├── main.rs
│       └── lib.rs                     # Entrypoint #[cfg_attr(mobile, tauri::mobile_entry_point)] (có menu desktop chưa cfg!)
├── desktop.html                       # HTML entrypoint cho bản Tauri static SPA
├── vite.config.ts                     # Cấu hình Web SSR (Nitro node-server, port 3000)
├── vite.desktop.config.ts             # Cấu hình Static SPA (outDir: "dist-desktop", dung lượng ~2.9 MB)
└── .github/workflows/ci-cd.yml        # CI/CD hiện build Web + Desktop (Win/macOS/Linux), chưa có job Android
```

---

## 2. Xác định công nghệ & Build Configuration

| Hạng mục | Chi tiết đo được từ codebase | Trạng thái cho Android |
|---|---|---|
| **Frontend Stack** | React `19.2.0`, TanStack Router `1.170.41`, TanStack Query `5.101.1`, Tailwind CSS `4.2.1` | `PASS` |
| **Build Tool** | Vite `8.1.5` (Rolldown) với cấu hình tách biệt `vite.desktop.config.ts` | `PASS` |
| **Lệnh build tĩnh** | `npm run build:desktop` → tạo `dist-desktop/index.html` (~`2.9 MB` toàn bộ bundle) | `PASS` |
| **Backend / SSR** | TanStack Start (`src/server.ts`) đã được tách hoàn toàn khỏi `dist-desktop` nhờ plugin `stillwater-desktop-overrides` | `PASS` |
| **Tauri Core** | `tauri = "2"`, `tauri-build = "2"`, macro `#[cfg_attr(mobile, tauri::mobile_entry_point)]` đã khai báo ở `src-tauri/src/lib.rs:80` | `CONDITIONAL` |
| **Thư mục `src-tauri/gen/android`** | Chưa khởi tạo (`npx tauri android init` chưa chạy) | `FAIL` (Blocker A1) |
| **Desktop-only code trong Rust** | `build_app_menu` & `app.set_menu(menu)` (`lib.rs:6-95`) và API cửa sổ (`set_fullscreen`, `set_size`, `center`) chưa bọc `#[cfg(desktop)]` | `FAIL` (Blocker A1) |

---

## 3. Đánh giá khả năng đóng gói Android (A0.6 Build Compatibility)

| Định dạng đầu ra | Lệnh Tauri 2 dự kiến | Khả năng hỗ trợ | Ghi chú kỹ thuật |
|---|---|---|---|
| **APK Debug** | `npx tauri android build --apk --debug` | `CONDITIONAL` | Tạo `app-universal-debug.apk` để sideload test trên thiết bị thật / emulator. |
| **APK Release (Universal)** | `npx tauri android build --apk` | `CONDITIONAL` | Cần keystore ký số Android (`keytool` + `keystore.properties` hoặc CI signing). |
| **APK phân chia kiến trúc (ABI split)** | `npx tauri android build --apk --split-per-abi` (hoặc `--target aarch64` / `armv7`) | `CONDITIONAL` | Giảm dung lượng APK (ưu tiên `aarch64-linux-android` cho máy hiện đại + `armv7-linux-androideabi` nếu cần máy cũ). |
| **AAB Release (Google Play)** | `npx tauri android build --aab` | `CONDITIONAL` | Bắt buộc khi phát hành lên Google Play Store; yêu cầu keystore release + Play App Signing. |

### Cấu hình Android SDK đề xuất
- **`minSdkVersion`: `24` (Android 7.0 Nougat)** — mức mặc định của Tauri 2, hỗ trợ ~97%+ thiết bị Android đang hoạt động, có Android System WebView cập nhật độc lập qua Play Store và hỗ trợ OpenGL ES 3.0 / WebGL. *(Có thể cân nhắc `26` / Android 8.0 nếu muốn đơn giản hóa Adaptive Icons & Audio focus).*
- **`targetSdkVersion` / `compileSdkVersion`**: `34` hoặc `35` (tuân thủ yêu cầu mới nhất của Google Play và SAF/Notification permission).
- **Môi trường build hiện tại**: Container hiện tại chỉ có Node.js `22.23.5` và npm `10.9.9` (không có `rustc`, `cargo`, JDK 17, Android SDK/NDK). Vì vậy, bước build APK/AAB ở các phase sau **bắt buộc thực hiện trên GitHub Actions (`ubuntu-latest`)** với JDK 17 + Android SDK/NDK + Rust Android targets (`aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`).
