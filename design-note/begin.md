# Plan: Gemini Status Companion Extension (Manifest V3)

Extension hiển thị icon/nhân vật động tương ứng với từng trạng thái phản hồi của Gemini ngay trên giao diện web (`gemini.google.com`), giúp trải nghiệm chờ và đọc câu trả lời sinh động hơn.

---

## 1. Mục tiêu & Phạm vi (MVP)
- **Nền tảng mục tiêu:** `https://gemini.google.com/*`
- **Các trạng thái (States):**
  - `idle`: Chờ người dùng nhập prompt (ngồi nghỉ / chớp mắt).
  - `thinking`: Gemini đang đọc prompt, phân tích hoặc suy luận (*"Thinking" / "Show thinking"*).
  - `writing`: Gemini đang stream câu trả lời ra màn hình.
  - `done`: Vừa trả lời xong (hiển thị icon vui vẻ trong 2.5s rồi tự động chuyển về `idle`).
- **Yêu cầu phi chức năng:**
  - Giao diện nổi bọc trong **Shadow DOM** để không bị CSS của Gemini ghi đè.
  - Không làm giật lag DOM (throttle/debounce `MutationObserver`).
  - Dễ thay thế bộ asset (GIF / WebP / Lottie) về sau.

---

## 2. Cấu trúc thư mục dự án

```text
gemini-status-companion/
├── manifest.json              # Cấu hình MV3 & quyền truy cập
├── content.js                 # Entry point: khởi tạo Observer + State Machine + UI
├── styles.css                 # Style cho widget (inject vào Shadow DOM)
├── adapters/
│   └── gemini.js              # Logic phát hiện trạng thái DOM riêng cho Gemini
├── popup/
│   ├── popup.html             # Cài đặt nhanh: Bật/tắt, chọn vị trí, đổi bộ icon
│   └── popup.js               # Lưu cấu hình vào chrome.storage.sync
└── assets/
    ├── idle.gif
    ├── thinking.gif
    ├── writing.gif
    └── done.gif