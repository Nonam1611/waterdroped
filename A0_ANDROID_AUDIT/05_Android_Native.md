# 05 — Kiểm Toán Tích Hợp Native Android (A0.4)

- **Trạng thái chung mục Android Native**: `CONDITIONAL` (Có **2 Blocker bắt buộc sửa ở A1** trong Rust/Capabilities trước khi biên dịch được APK; các plugin `fs`, `dialog`, `clipboard-manager`, `notification`, `opener` đều có bản hỗ trợ Android trong Tauri 2 nhưng cần xử lý giới hạn bộ nhớ và vòng đời di động).

---

## Bảng đánh giá từng hạng mục Android Native

| Hạng mục | Hiện trạng mã nguồn | Rủi ro trên Android | Trạng thái |
|---|---|---|---|
| **Quyền lưu trữ (`fs`)** | Ghi `stillwater-state.json` vào `$APPDATA/**`; đọc/ghi tệp chọn qua `dialog` | Không cần xin quyền `READ/WRITE_EXTERNAL_STORAGE` cũ. Tuy nhiên `openLocalMediaFile()` dùng `readFile()` nạp toàn bộ file vào RAM JS → **dễ gây OOM crash nếu chọn video nặng (>50–100 MB)**. | `CONDITIONAL` |
| **Chọn & Lưu tệp (`dialog`)** | `open()` chọn ảnh/video/json; `save()` lưu GIF/json (`desktop-bridge.ts`) | Trên Android dùng Storage Access Framework (SAF) trả về `content://` URI. Cần kiểm thử thực tế `tauri-plugin-fs` đọc/ghi URI SAF cho `.gif` và `.json`, cũng như hành vi `filters` MIME trên Android Picker. | `CONDITIONAL` |
| **Android Back Button** | **Chưa có xử lý** | Nhấn nút Back vật lý/cử chỉ trên Android khi đang mở Modal/Panel hoặc đang ở `/auth` có thể thoát thẳng ứng dụng thay vì đóng menu/quay lại `/`. | `FAIL` (cần làm ở A2) |
| **Chuyển nền / Vòng đời (Lifecycle)** | Desktop dùng `WindowEvent::CloseRequested` (`lib.rs:135`). `WaterSurface` tạm dừng khi `document.hidden`, nhưng `DecorLayer` & `water-audio` chưa dừng khi ẩn app. | Khi user chuyển app sang nền hoặc khóa màn hình: (1) Âm thanh nước/mưa tiếp tục phát ngầm; (2) WebGL context có thể bị thu hồi (`webglcontextlost` chưa xử lý); (3) State có thể mất nếu Android kill tiến trình mà không gửi `CloseRequested`. | `CONDITIONAL` |
| **Xoay màn hình (Orientation)** | `WaterSurface` dùng `ResizeObserver`, `DecorLayer` lắng nghe `window.resize` | `getCapability()` (`device-capability.ts:38-41`) **cache cứng kết quả lần đầu** (`cached`). Xoay dọc↔ngang không cập nhật lại `small` / `pixelCap` / `maxDpr`. Ngoài ra bàn phím ảo làm co `innerHeight`, khiến khung hình bị tính lại đột ngột. | `CONDITIONAL` |
| **Thông báo (`notification`)** | Kiểm tra & xin quyền `requestPermission()` trước khi gửi (`desktop-bridge.ts:127-134`) | Trên Android 13+ (API 33+) bắt buộc khai báo quyền `POST_NOTIFICATIONS` trong `AndroidManifest.xml` (do plugin tự thêm hoặc kiểm tra lại ở A1). Chủ yếu phục vụ thông báo xuất GIF/lưu tệp. | `PASS` |
| **Desktop-only API trong Rust & UI** | `lib.rs:6-95` gọi `MenuBuilder` + `app.set_menu(menu)` không có `#[cfg(desktop)]`; `index.tsx` dùng `isTauri()` bật tính năng Updater/Fullscreen | **Blocker biên dịch/chạy Android**: Menu bar (`Tệp`, `Hiển thị`...) và API kích thước cửa sổ (`set_size`, `set_fullscreen`, `center`) là Desktop-only. Đồng thời trên Android, `isTauri()` trả về `true` khiến app tự gọi `checkDesktopUpdate()` sau 3 giây khi mở app dù plugin updater đã bị loại khỏi build Android! | `FAIL` (Blocker A1) |

---

## Chi tiết danh sách Plugin trong `src-tauri/Cargo.toml`

| Plugin | Có hỗ trợ Android (Tauri 2)? | Hành động cần làm |
|---|---|---|
| `tauri-plugin-fs` (`v2`) | Có (hỗ trợ `$APPDATA` & SAF URI) | Thay cách đọc nguyên video vào RAM (`readFile`) bằng stream/cảnh báo giới hạn dung lượng hoặc copy vào cache cục bộ + `convertFileSrc`. |
| `tauri-plugin-dialog` (`v2`) | Có (SAF picker) | Kiểm thử chọn ảnh/video & lưu GIF/JSON trên Android 10–14. |
| `tauri-plugin-clipboard-manager` (`v2`) | Có | Không cần sửa; kiểm thử sao chép JSON thông số nước. |
| `tauri-plugin-notification` (`v2`) | Có | Kiểm tra quyền `POST_NOTIFICATIONS` trên Android 13+. |
| `tauri-plugin-opener` (`v2`) | Có (Intent mở trình duyệt ngoài) | Dùng cho liên kết ngoài / luồng OAuth Custom Tabs nếu triển khai sau. |
| `tauri-plugin-process` (`v2`) | Có (nhưng `relaunch` chủ yếu cho desktop updater) | Giữ nguyên hoặc bọc check nền tảng trước khi gọi `relaunch`. |
| `tauri-plugin-updater` (`v2`) | **Không** (đã bọc `cfg(not(android/ios))` trong `Cargo.toml:26` & `#[cfg(desktop)]` trong `lib.rs:90`) | **Phải chặn ở Frontend**: Không gọi `checkDesktopUpdate()` khi chạy trên Android! |
