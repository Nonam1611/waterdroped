# 03 — Kiểm Toán Đồ Họa & Mô Phỏng Khoa Học (A0.2 — Critical)

> **Lưu ý đặc thù Android**: Tauri Android sử dụng **Android System WebView** (Chromium phụ thuộc phiên bản WebView trên máy người dùng và driver GPU di động Adreno/Mali/PowerVR). Kết quả chạy tốt trên trình duyệt Desktop **không đảm bảo** tương đương trên Android nếu chưa kiểm chứng các giới hạn phần cứng WebView di động.

| ID | Thành phần | Hiện trạng trong Stillwater | Trạng thái |
|---|---|---|---|
| **SR-01** | **Canvas 2D** | `DecorLayer.tsx` vẽ đáy biển/cá Koi; `record-gif.ts` đọc pixel khung hình | `CONDITIONAL` |
| **SR-02** | **WebGL** | `WaterSurface.tsx` dùng WebGL 1 (`preserveDrawingBuffer: true`) | `CONDITIONAL` |
| **SR-03** | **Three.js** | Không sử dụng trong dự án | `PASS` (N/A) |
| **SR-04** | **Shader & Ánh sáng** | Fragment shader GLSL ES 1.00 dài (~240 dòng), `highp float`, vòng lặp lồng nhau | `CONDITIONAL` |
| **SR-05** | **Animation** | 2 vòng `requestAnimationFrame` song song (WebGL + Canvas 2D) | `CONDITIONAL` |
| **SR-06** | **Math rendering** | Không sử dụng KaTeX / MathJax | `PASS` (N/A) |
| **SR-07** | **Web Workers** | Không sử dụng Web Workers (nén GIF chạy đồng bộ trên Main Thread) | `CONDITIONAL` |
| **SR-08** | **WebAssembly** | Không sử dụng WASM | `PASS` (N/A) |

---

## Phân tích chi tiết từng thành phần mô phỏng

### SR-01 — Canvas 2D (`DecorLayer.tsx` & `record-gif.ts`) — `CONDITIONAL`
- `DecorLayer.tsx` vẽ cát, sao biển, vỏ sò, san hô (đệ quy bậc 4), rêu, tảo và tối đa 4–8 con cá Koi (`limitFishCount`) có phản xạ né điểm chạm và né xoáy nước.
- **Rủi ro trên Android WebView**:
  1. Kích thước canvas tính bằng `innerWidth * cap.decorDpr` (`DecorLayer.tsx:22`) trên sự kiện `resize`, nhưng `DecorLayer` vẫn tiếp tục chạy `requestAnimationFrame` ngay cả khi tab/WebView ẩn (`document.hidden` chỉ được kiểm tra ở `WaterSurface.tsx`, chưa kiểm tra ở `DecorLayer.tsx`!).
  2. Tốc độ bơi của cá (`f.x += Math.cos(f.a) * f.v / 60`) đang giả định cố định **60 FPS** (`DecorLayer.tsx:80`). Trên màn hình Android **90Hz / 120Hz** (Samsung, Pixel, Xiaomi), cá sẽ bơi nhanh gấp **1.5x – 2x** so với web Desktop 60Hz nếu không nhân theo `dt` (delta time).

### SR-02 — WebGL Context (`WaterSurface.tsx`) — `CONDITIONAL`
- `WaterSurface.tsx:323` khởi tạo WebGL 1:
  ```ts
  canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" })
  ```
- Đã có fallback an toàn: nếu WebGL lỗi, thẻ `<img className="water-fallback">` bên dưới vẫn hiển thị ảnh đáy nước tĩnh (`WaterSurface.tsx:602`).
- **3 Rủi ro lớn trên Android System WebView**:
  1. **Thiếu xử lý `webglcontextlost` / `webglcontextrestored`**: Trên Android, khi người dùng chuyển sang app khác hoặc hệ thống thiếu RAM GPU, Android WebView có thể thu hồi WebGL context. Hiện tại `WaterSurface.tsx` chưa lắng nghe 2 sự kiện này nên khi quay lại app, mặt nước có thể bị đen hoặc đứng hình hoàn toàn.
  2. **`preserveDrawingBuffer: true`**: Đang bật luôn để phục vụ xuất GIF (`ctx.drawImage(canvas)`). Trên GPU di động dạng tile-based (Adreno/Mali), `preserveDrawingBuffer: true` buộc copy backbuffer mỗi khung hình, làm tăng băng thông bộ nhớ và giảm FPS.
  3. **Nhận diện cấu hình phần cứng sai lệch (`src/lib/device-capability.ts:20-24`)**:
     - Android System WebView thường **không cung cấp** hoặc làm mờ `navigator.deviceMemory` (`undefined` → code fallback thành `8` GB!).
     - Điện thoại Android tầm trung/giá rẻ thường có CPU 8 nhân (`hardwareConcurrency = 8`), nên điều kiện `cores <= 4 || mem <= 4` không bắt được GPU yếu! Với màn hình `360x800`, `small = true` → máy bị xếp vào tier `"mid"` (`autoStart = medium`, `autoMax = high`) thay vì `"low"`.

### SR-03 — Three.js (`PASS` — Không sử dụng)
- Đã quét toàn bộ mã nguồn và `package.json`: dự án **không sử dụng Three.js** hoặc mô hình 3D mesh/GLTF. Hiệu ứng chiều sâu đáy nước, khúc xạ ánh sáng và bọt nước được tạo hoàn toàn bằng **GLSL 2D fragment shader** trên một quad toàn màn hình (2 tam giác).

### SR-04 — Shader, Ánh sáng & Texture (`CONDITIONAL — Trọng tâm kiểm thử`)
- Shader trong `WaterSurface.tsx:17-257` sử dụng `precision highp float;`.
  - **Rủi ro `highp` trên GPU Android cũ**: Một số GPU cũ trên Android 7–8 không hỗ trợ `highp` trong fragment shader (dù `graphics-diagnostics.ts` có hàm phát hiện `highpFragmentPrecision`, `WaterSurface.tsx` hiện **chưa fallback về `mediump`** nếu `HIGH_FLOAT` trả về `0`). Trên đa số máy Android 9+ (OpenGL ES 3.0), `highp` hoạt động bình thường nhưng tốn nhiều thanh ghi hơn `mediump`.
  - **Chi phí ALU trên mỗi pixel (Fragment Bound)**: Trong mỗi frame, từng pixel màn hình có thể chạy:
    - Tối đa `32` vòng lặp ripple × (`1` sóng chính + `4` sóng phản xạ tường = `5` hàm `wave()`) + `14` vòng lặp tính giọt nước bắn (`splash`) khi `age < 0.7 && dist < 0.2`.
    - Cộng thêm `3` xoáy nước (`uVortex`), `6` vector dòng chảy (`uFlow`), `3` lớp hạt theo mùa (`uPartAmount`), ánh sáng mặt trời/trăng, Beer-Lambert, hiệu ứng suối và phát quang sinh học (`uGlow`).
    - Trên điện thoại độ phân giải cao (1080×2400), nếu người dùng chạm liên tục tạo 20–32 sóng có tia nước bắn cùng lúc, GPU di động rất dễ rớt xuống `< 30 FPS` và nóng máy trước khi cơ chế Auto-Quality hạ xuống mức `low` (`dpr: 0.6`, `max: 12`).
  - **Texture & Video Background**:
    - Texture dùng `CLAMP_TO_EDGE` + `LINEAR` — hợp lệ với ảnh Non-Power-Of-Two (NPOT) trong WebGL 1.
    - Đã xử lý đúng `crossOrigin = "anonymous"` chỉ áp dụng cho link `http(s)://` (`WaterSurface.tsx:463-483`), tránh lỗi tainted/CORS trên `blob:` nội bộ.
    - Với video nền (`HTMLVideoElement`), `requestVideoFrameCallback` có fallback `_poll` (`currentTime`), và `playsInline + muted + autoplay` tương thích chính sách autoplay của Android WebView, nhưng cần test giải mã phần cứng video 4K/MOV trên Android (có thể văng lỗi codec hoặc đen khung hình trên một số bản Android WebView cũ).

### SR-05 — Animation (`CONDITIONAL`)
- Đạt ổn định tốt ở `WaterSurface.tsx` (tự động nâng/hạ mức `low/medium/high/ultra` theo FPS mỗi 1 giây, khóa giới hạn pixel render tối đa `2.2 MP`).
- Cần đồng bộ `deltaTime` cho `DecorLayer` (fix 90Hz/120Hz) và tạm dừng vòng `rAF` của `DecorLayer` + `Web Audio` khi `document.hidden === true`.

### SR-06, SR-07, SR-08 — Math, Web Workers & WASM
- **SR-06 Math rendering**: Không dùng KaTeX/MathJax (`PASS`).
- **SR-07 Workers**: Không có Web Worker tính toán khoa học; tuy nhiên hàm `recordGif()` (`src/lib/record-gif.ts`) chạy `quantize()` + `applyPalette()` 50 khung hình ngay trên Main Thread, dễ gây giật giao diện trong 5 giây quay GIF trên CPU ARM di động (`CONDITIONAL` — nên chuyển sang Web Worker ở phase sau nếu cần mượt).
- **SR-08 WASM**: Không có WebAssembly (`PASS`).
