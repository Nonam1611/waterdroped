# 04 — Kiểm Toán Khả Năng Hoạt Động Offline (A0.3)

- **Trạng thái chung mục Offline**: `PASS` (đối với mô phỏng cốt lõi) / `CONDITIONAL` (đối với khôi phục hình nền cục bộ và xử lý trạng thái mạng cho tính năng AI & Tài khoản).

---

## 1. Tài nguyên đóng gói cục bộ & Cache

| Thành phần | Hiện trạng | Có sẵn Offline trong APK? |
|---|---|---|
| Core HTML/JS/CSS (`dist-desktop/`) | ~`2.9 MB` (đóng gói thẳng vào APK qua `frontendDist`) | Có (`100%`) |
| Ảnh đáy nước mặc định (`water-bed.jpg`) | ~`303 KB` (nằm trong `dist-desktop/assets/`) | Có (`100%`) |
| Icons & Manifest (`favicon.ico`, `app-icon.svg`) | Đóng gói cục bộ | Có (`100%`) |
| 3 Bối cảnh (`WATER_SCENES`) & Thông số mặc định | Dữ liệu tĩnh trong `src/lib/water-scenes.ts` | Có (`100%`) |
| Âm thanh nước/mưa | Tổng hợp bằng Web Audio API (`water-audio.ts`), không tải file mp3/wav | Có (`100%`) |
| Service Worker / IndexedDB | Hiện **không sử dụng** Service Worker hay IndexedDB | Không cần SW trong Tauri APK |

> **Nhận xét**: Do Tauri 2 phục vụ toàn bộ `dist-desktop/` từ bundle cục bộ bên trong APK (`tauri.localhost`), ứng dụng không phụ thuộc Service Worker để chạy offline như PWA web thuần.

---

## 2. Lưu trữ cục bộ & Khả năng khôi phục dữ liệu

### Cơ chế lưu trữ hiện tại
1. **`localStorage`**:
   - `sw-decor`: lưu danh sách vật trang trí đáy nước & số lượng cá (`src/routes/index.tsx:205`).
   - `sw-desktop-state-v1`: lưu toàn bộ `StillwaterSnapshot` (thông số nước, vật lý, ánh sáng, mùa, bọt, âm thanh, mưa, cá, trang trí) (`src/lib/desktop-bridge.ts:269`).
   - `sw-desktop-auto-update`: tùy chọn kiểm tra cập nhật (`desktop-bridge.ts:316`).
2. **File hệ thống (`$APPDATA/stillwater-state.json`)**:
   - Đọc/ghi qua `@tauri-apps/plugin-fs` (`BaseDirectory.AppData`) với debounce `350ms` và hàm `sanitizeSnapshot()` chống hỏng JSON.
   - Trên Android, `$APPDATA` trỏ vào bộ nhớ riêng của ứng dụng (`/data/data/app.stillwater.desktop/files/`), hoạt động ổn định và không bị xóa nhầm như cache trình duyệt.

### Khoảng trống cần khắc phục
- **Mất hình nền cục bộ khi đóng app**: Khi người dùng chọn ảnh/video từ máy (`openLocalMediaFile()`), app tạo URL tạm `blob:` (`URL.createObjectURL(blob)`). URL này **không được lưu** trong `StillwaterSnapshot` và sẽ mất hoàn toàn khi Android đóng ứng dụng.
- **Thiếu lưu một số trạng thái UI/Hiệu ứng**: `quality`, `vortexMode`, `glow`, `flow`, `streamMode` chưa nằm trong `StillwaterSnapshot`.
- **Sự kiện lưu trước khi thoát trên Android**: App hiện lắng nghe `stillwater:before-close` (từ `WindowEvent::CloseRequested` của Desktop). Trên Android, hệ điều hành có thể kill app ở chế độ nền mà không gửi sự kiện đóng cửa sổ Desktop; cần lưu ngay lập tức khi nhận sự kiện `visibilitychange` (`hidden`) hoặc `pagehide`.

---

## 3. Phân loại chức năng Online / Offline

| Nhóm chức năng | Hoạt động Offline? | Hành vi khi mất mạng trên Android |
|---|---|---|
| **Mô phỏng mặt nước WebGL** (chạm, mưa, xoáy, phát quang, dòng chảy, suối) | **Offline 100%** | Bình thường, mượt mà |
| **3 Bối cảnh sẵn có, Vật lý, Ánh sáng, Mùa, Cá & Trang trí** | **Offline 100%** | Bình thường |
| **Âm thanh mặt nước & mưa** (Web Audio) | **Offline 100%** | Bình thường |
| **Xuất GIF 5s & Xuất/Nhập cấu hình `.json`** | **Offline 100%** | Bình thường (qua SAF Android) |
| **Chọn ảnh/video nền từ bộ nhớ máy** | **Offline 100%** | Bình thường (cần lưu ý giới hạn RAM với video lớn) |
| **Chẩn đoán WebGL / Đồ họa** | **Offline 100%** | Bình thường |
| **Tạo mặt nước bằng AI** (`water-ai.desktop.ts`) | **Cần Internet** | Hiển thị thông báo lỗi tiếng Việt rõ ràng; không làm treo app |
| **Dán link URL ảnh/video từ Internet** | **Cần Internet** | Lỗi tải ảnh → tự động fallback về nền mặc định & báo lỗi |
| **Đăng nhập / Lưu đồng bộ tài khoản Supabase** (`/auth`, `AccountPanel`) | **Cần Internet** | Nút đăng nhập/đồng bộ báo lỗi kết nối; dữ liệu cục bộ vẫn giữ nguyên |

---

## 4. Xung đột dữ liệu khi có mạng trở lại
- Hiện chưa có cơ chế tự động đồng bộ nền (background sync). Tài khoản Supabase (`AccountPanel.tsx`) dùng mô hình **Lưu / Tải lại thủ công** (`save` / `load` trên bảng `profiles`), nên **không có xung đột tự động ngầm**; tuy nhiên `AccountPanel` bỏ qua hình nền `blob:` khi đồng bộ lên cloud (`bgUrl && !bgUrl.startsWith("blob:")`).
