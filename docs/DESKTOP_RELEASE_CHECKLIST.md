# Stillwater Desktop — Quy Trình Phát Hành & Kiểm Thử (P0–P7)

## 1. Thiết lập khóa Auto Updater & Ký số (khi sẵn sàng phát hành rộng rãi)

1. Tạo cặp khóa ký Tauri Updater:
   ```sh
   npx tauri signer generate -w ~/.tauri/stillwater.key
   ```
2. Sao chép chuỗi public key vào `src-tauri/tauri.conf.json` -> `plugins.updater.pubkey` **hoặc** lưu vào GitHub Secret `TAURI_SIGNING_PUBLIC_KEY`.
3. Thêm vào GitHub Repository Secrets:
   - `TAURI_SIGNING_PUBLIC_KEY`, `TAURI_SIGNING_PRIVATE_KEY` và `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (bắt buộc để phát hành Auto Update có chữ ký xác thực và tạo `latest.json`).
   - macOS (tùy chọn để Notarization): `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`.
   - Windows (tùy chọn): `WINDOWS_CERTIFICATE`, `WINDOWS_CERTIFICATE_PASSWORD`.
4. Biến môi trường tùy chọn cho tính năng AI trên bản Desktop tĩnh:
   - `VITE_STILLWATER_AI_API_URL`: endpoint HTTPS proxy nhận `{ prompt }` và trả về JSON `WaterParams`.

## 2. Bảng Kiểm Thử Bắt Buộc Trước Khi Gắn Nhãn Stable (P7)

| Hạng mục | Điều kiện PASS | Trạng thái |
|---|---|---|
| **Installation** | Cài đặt thành công trên Windows (`.exe`/`.msi`), macOS Apple Silicon & Intel (`.dmg`), Linux (`.AppImage`/`.deb`) | [ ] |
| **Startup** | Khởi động bình thường, hiển thị cửa sổ `Stillwater` 1280×800 và nền nước tức thì | [ ] |
| **Routing** | Điều hướng `/` ↔ `/auth` và tải tài nguyên tĩnh không lỗi 404 | [ ] |
| **2D Simulation** | Lớp `DecorLayer` (cá Koi, san hô, cát, vỏ sò, tảo) khớp tọa độ chuột & `devicePixelRatio` | [ ] |
| **3D / WebGL Simulation** | Shader sóng nước, xoáy, dòng chảy, suối, phát quang, sương giá chạy mượt 60 FPS trên WebView2 / WKWebView / WebKitGTK | [ ] |
| **API** | Gọi AI proxy ổn định khi có `VITE_STILLWATER_AI_API_URL`, báo lỗi an toàn khi ngoại tuyến | [ ] |
| **Authentication** | Chạy ổn định ở chế độ local-first khi không có Supabase; không treo trang đăng nhập | [ ] |
| **Storage** | Tự động lưu & khôi phục bối cảnh từ `$APPDATA/stillwater-state.json` và xuất/nhập file `.json` | [ ] |
| **Update** | Kiểm tra bản mới từ `latest.json`, từ chối gói sai chữ ký, cập nhật & khởi động lại thành công | [ ] |
| **Uninstall** | Gỡ cài đặt sạch, không để lại tiến trình nền | [ ] |

## 3. Lệnh Tạo Tag Phát Hành

```sh
git tag v1.0.0
git push origin v1.0.0
```
