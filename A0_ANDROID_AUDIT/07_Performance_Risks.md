# 07 — Đánh Giá Rủi Ro Hiệu Năng & Chỉ Số Cần Kiểm Thử (A0.7)

> **Lưu ý về phương pháp đo**: Tại Phase A0 chưa khởi tạo `src-tauri/gen/android` và chưa có thiết bị/emulator Android để chạy APK thực tế, nên toàn bộ chỉ số runtime được đánh dấu `NOT TESTED` kèm **ước lượng định lượng từ phân tích tĩnh** và **ngưỡng đạt (PASS target)** cho Phase A1–A3.

---

## 1. Bảng chỉ số hiệu năng mục tiêu (A0.7 Metrics)

| Chỉ số | Tình trạng đo A0 | Phân tích tĩnh từ mã nguồn hiện tại | Mục tiêu PASS (trên máy Android tầm trung) |
|---|---|---|---|
| **App startup** | `NOT TESTED` | Bundle tĩnh `dist-desktop` chỉ `2.9 MB` (ảnh nền `303 KB`), không chờ SSR hay API khi mở app. Dự kiến cold start WebView ~`1.0–2.2s`. Lưu ý `index.tsx:358` hiện có timer 3s kiểm tra update desktop cần tắt trên Android. | `< 2.5s` hiển thị ảnh nền & tương tác được mặt nước |
| **Memory (RAM)** | `NOT TESTED` | Khung hình WebGL bị trần ở `2.2 MP`, `DecorLayer` capped ở `<= 1.5x` DPR. **Rủi ro OOM cao** ở `openLocalMediaFile()` (`desktop-bridge.ts:194`) khi đọc toàn bộ file ảnh/video vào `Uint8Array` + `Blob` trong RAM JS, và `recordGif()` giữ 50 frame RGBA trong bộ nhớ. | `< 250 MB` bình thường; không crash OOM khi chọn ảnh/video |
| **2D Rendering (`DecorLayer`)** | `NOT TESTED` | Vẽ san hô đệ quy bậc 4 + tối đa `4–8` cá Koi mỗi frame. Chưa có `deltaTime` nên màn 90Hz/120Hz cá bơi quá nhanh; chưa dừng `rAF` khi `document.hidden`. | `>= 55–60 FPS` ổn định, tốc độ cá chuẩn theo thời gian thực |
| **3D / Shader Rendering (`WaterSurface`)** | `NOT TESTED` | Shader fragment WebGL 1 có `32 ripples × (5 sóng + 14 giọt bắn)` + xoáy + dòng chảy + hạt mùa + phát quang. Trên GPU Adreno/Mali tầm trung, nhiều sóng cùng lúc ở độ phân giải cao có thể làm tụt FPS trước khi Auto-Quality hạ xuống mức `low`. | `>= 50 FPS` ở Auto-Quality (tối thiểu `>= 30 FPS` khi stress test mưa + vuốt liên tục) |
| **Storage / Dung lượng APK & Cache** | `NOT TESTED` | `dist-desktop` = `2.9 MB`. APK Release 1 kiến trúc (`arm64-v8a`) dự kiến ~`12–18 MB`; file lưu trạng thái `$APPDATA/stillwater-state.json` `< 15 KB`. | APK `< 35 MB`; AppData state `< 1 MB` |
| **Battery & Nhiệt độ** | `NOT TESTED` | **Rủi ro tiêu thụ pin cao**: Cả `WaterSurface` và `DecorLayer` đều chạy vòng lặp `rAF` liên tục 60–120fps kể cả khi mặt nước đứng yên không có sóng. Bật thêm `preserveDrawingBuffer: true` làm tăng tải băng thông GPU tile-based trên Android. | Không tăng nhiệt bất thường trong 10 phút; tiêu thụ `0%` CPU/GPU khi app vào nền |
| **Stability (Crash / ANR)** | `NOT TESTED` | **3 nguyên nhân dễ gây đen/treo**: (1) Thiếu `webglcontextlost`/`webglcontextrestored`; (2) `deviceMemory` trả `undefined` khiến máy Android yếu bị phân loại nhầm tier `"mid"`; (3) `recordGif()` chạy đồng bộ trên Main Thread có thể gây khựng UI 3–5 giây. | `0` crash / ANR; tự phục hồi WebGL sau khi chuyển app và quay lại |

---

## 2. Tổng hợp điểm nghẽn hiệu năng cần tối ưu ở Phase A2 / A3

1. **Phát hiện cấu hình phần cứng Android chính xác hơn (`src/lib/device-capability.ts`)**:
   - Không mặc định `deviceMemory ?? 8` trên thiết bị di động cảm ứng (`pointer: coarse` / Android userAgent) vì WebView Android thường ẩn `deviceMemory`, dẫn tới xếp nhầm chip 8 nhân giá rẻ vào tier `"mid"` hoặc `"high"`.
2. **Tối ưu GPU Shader & WebGL Buffer (`src/components/WaterSurface.tsx`)**:
   - Lắng nghe `webglcontextlost` / `webglcontextrestored` để tự khởi tạo lại shader & texture khi Android thu hồi context.
   - Cân nhắc tắt `preserveDrawingBuffer: true` mặc định trên Android (hoặc đọc frame trước khi kết thúc frame / dùng fallback chỉ khi quay GIF) để GPU di động không phải copy framebuffer mỗi 16ms.
   - Bổ sung kiểm tra `HIGH_FLOAT` để hạ `precision mediump float;` trên GPU Android cũ không hỗ trợ `highp` fragment.
   - Giảm số giọt bắn `k < 14` (ví dụ `6–8` trên tier `low`) hoặc giảm `MAX_RIPPLES` khi `auto` ở mức `low`.
3. **Đồng bộ vòng đời & Tiết kiệm pin (`DecorLayer.tsx`, `water-audio.ts`)**:
   - Dừng vòng `rAF` của `DecorLayer` khi `document.hidden === true` và dùng `deltaTime` thay cho `/ 60`.
   - Tạm dừng (`ctx.suspend()`) Web Audio khi ẩn ứng dụng.
4. **Giới hạn dung lượng video/ảnh cục bộ (`desktop-bridge.ts`)**:
   - Không nạp file video hàng trăm MB qua `readFile()` vào JS heap; giới hạn dung lượng hoặc phát qua giao thức tệp cục bộ an toàn.
