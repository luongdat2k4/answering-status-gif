# Plan: Remine — Gemini Status Companion Extension (MV3)

Tài liệu thiết kế ý tưởng và kế hoạch triển khai Chrome Extension (Manifest V3) sử dụng **Vue 3 + TypeScript + Tailwind CSS + `@iconify/vue`**, giúp hiển thị nhân vật động theo từng trạng thái tương tác trên `gemini.google.com`.

---

## 1. Ý tưởng & Trải nghiệm người dùng (Concept & UX)

### 1.1. Ý tưởng cốt lõi
Thay vì chỉ nhìn con trỏ nhấp nháy hay nút loading khô khan khi dùng Gemini, **Remine** đóng vai một "người bạn đồng hành" (desktop/web pet) ở góc màn hình. Nhân vật sẽ phản ứng real-time theo cả hành động của **người dùng** lẫn **AI**.

### 1.2. Mapping bộ Asset hiện có (`assets/`)
Dựa trên 5 file GIF hiện có trong `e:\project\remine\assets\`, ta mở rộng từ 4 trạng thái trong `begin.md` lên **5 trạng thái**:

| State | Asset File | Ngữ cảnh kích hoạt | Hành vi chuyển tiếp |
| :--- | :--- | :--- | :--- |
| `idle` | `waiting_user_input.gif` | Mặc định khi mở Gemini, chưa có tương tác | Chuyển sang `user_typing` khi gõ, hoặc `thinking` khi gửi |
| `user_typing` | `user_typing.gif` | Người dùng đang gõ prompt vào ô nhập liệu | Sau ~1.5s ngừng gõ → về `idle`; nhấn gửi → `thinking` |
| `thinking` | `ai_thingking.gif` *(lưu ý đúng tên file)* | Gemini đang đọc prompt / *"Thinking"* / *"Show thinking"* | Khi bắt đầu xuất hiện text trả lời → `writing` |
| `writing` | `ai_typing.gif` | Gemini đang stream câu trả lời ra màn hình | Khi stream kết thúc (nút Stop biến mất) → `done` |
| `done` | `ai_complete_answer.gif` | AI vừa hoàn thành câu trả lời | Tự động giữ **2.5s** rồi về `idle` (hoặc ngắt ngay sang `user_typing` nếu user gõ tiếp) |

### 1.3. Các tính năng UX đề xuất
- **Floating Companion Widget (Shadow DOM):**
  - Hiển thị nổi ở góc màn hình (mặc định góc dưới bên phải, tránh đè lên nút gửi của Gemini).
  - Hỗ trợ **kéo thả tự do (Draggable)** hoặc chọn nhanh 4 góc cố định trong cài đặt; tự động lưu vị trí.
  - **Mini Hover Toolbar** (dùng `@iconify/vue`): Khi di chuột vào nhân vật sẽ hiện thanh công cụ nhỏ (thu gọn/mở rộng, tắt tạm thời trên tab hiện tại, mở nhanh cài đặt).
- **Speech Bubble (Tùy chọn bật/tắt):**
  - Bong bóng thoại nhỏ phía trên nhân vật hiển thị trạng thái ngắn gọn (VD: *"Đang suy nghĩ..."*, *"Đang viết nè..."*, *"Xong rồi!"*).
- **Tùy biến giao diện (Customization):**
  - Chọn kích thước nhân vật (`Small` / `Medium` / `Large`).
  - Điều chỉnh độ trong suốt (`Opacity`) khi không hover để không che nội dung chat.
  - Tự động thích ứng **Dark / Light Mode** đồng bộ với giao diện Gemini.
- **Mở rộng tương lai (Phase 2+):**
  - Âm thanh thông báo nhẹ (ting!) khi chuyển sang `done` (hữu ích khi chuyển tab khác chờ Gemini trả lời dài).
  - Cho phép người dùng import/đổi bộ GIF pack khác hoặc hỗ trợ thêm ChatGPT / Claude thông qua kiến trúc `adapters/`.

---

## 2. Kiến trúc Công nghệ (Tech Stack)

- **Framework:** Vue 3 (`<script setup lang="ts">`, Composition API)
- **Ngôn ngữ:** TypeScript (strict mode)
- **Build Tool:** Vite + `@crxjs/vite-plugin`
  - Hỗ trợ chuẩn Manifest V3, Hot Module Replacement (HMR) khi dev extension, tự động đóng gói Content Script, Popup và `web_accessible_resources`.
- **Styling:** Tailwind CSS
  - **Xử lý cô lập CSS (Shadow DOM):** Import CSS dạng `?inline` (hoặc inject `<style>` vào `ShadowRoot`) để Tailwind chỉ có tác dụng bên trong widget, không bị CSS của Gemini ghi đè và không làm hỏng layout của Gemini.
- **Icons:** `@iconify/vue`
  - Sử dụng cho các nút điều khiển trên Widget (drag, minimize, settings) và giao diện Popup (chọn vị trí, kích thước, toggle).
- **Lưu trữ & Đồng bộ:** `chrome.storage.sync`
  - Tạo composable `useSettings()` lắng nghe `chrome.storage.onChanged` giúp thay đổi ở Popup áp dụng ngay lập tức lên tab Gemini đang mở mà không cần F5.

---

## 3. Thiết kế Kỹ thuật (Technical Design)

### 3.1. State Machine (`src/core/stateMachine.ts`)
Đảm bảo chuyển trạng thái mượt mà, tránh nhấp nháy (flicker) khi DOM của Gemini cập nhật liên tục:
- **Thứ tự ưu tiên:** `thinking` > `writing` > `done` > `user_typing` > `idle`.
- **Debounce / Hysteresis:**
  - `user_typing`: Lắng nghe sự kiện `input` trên ô nhập liệu, đặt timer `1500ms` để quay về `idle`.
  - `done`: Chỉ kích hoạt khi trạng thái trước đó là `thinking` hoặc `writing`. Dùng `setTimeout(2500ms)` để về `idle`; hủy timer ngay nếu user gõ tiếp hoặc gửi prompt mới.

### 3.2. Gemini DOM Adapter (`src/adapters/gemini.ts`)
Trang `gemini.google.com` là một Single Page Application (SPA), DOM thay đổi liên tục:
- **Quan sát hiệu năng cao:** Dùng `MutationObserver` kết hợp throttle (`requestAnimationFrame` hoặc `120ms`) để không gây giật lag khi AI stream text dài.
- **Chiến lược phát hiện (Multi-signal fallback):**
  - *Phát hiện `user_typing`:* Gắn listener (`input`, `compositionupdate` cho bộ gõ tiếng Việt) vào vùng nhập liệu (`rich-textarea` / `[contenteditable="true"]`).
  - *Phát hiện `thinking` / `writing`:* Kiểm tra sự tồn tại của nút **Stop response**, indicator **"Thinking" / "Show thinking"**, hoặc trạng thái đang streaming của message block cuối cùng.
  - *Xử lý chuyển đoạn chat (SPA Navigation):* Lắng nghe thay đổi URL hoặc re-attach listener khi ô nhập liệu được render lại.

### 3.3. Load Asset an toàn trong Content Script
- Toàn bộ file GIF trong `assets/` được khai báo trong `web_accessible_resources` của `manifest.json` (chỉ cấp quyền cho `https://gemini.google.com/*`).
- Trong Vue component, lấy đường dẫn qua `chrome.runtime.getURL('assets/...')` và preload ảnh để chuyển trạng thái tức thì không bị khựng khung hình.

---

## 4. Cấu trúc thư mục dự án đề xuất

```text
remine/
├── design-note/                  # Tài liệu thiết kế & plan
├── assets/                       # Bộ GIF gốc (hoặc chuyển/copy vào public/assets khi build)
│   ├── waiting_user_input.gif
│   ├── user_typing.gif
│   ├── ai_thingking.gif
│   ├── ai_typing.gif
│   └── ai_complete_answer.gif
├── src/
│   ├── manifest.config.ts        # Cấu hình MV3 cho @crxjs/vite-plugin
│   ├── types/
│   │   └── companion.ts          # Enum/Type cho State, Position, Settings
│   ├── core/
│   │   └── stateMachine.ts       # Quản lý chuyển đổi 5 trạng thái & timers
│   ├── adapters/
│   │   ├── types.ts              # Interface chung (PlatformAdapter) để dễ mở rộng
│   │   └── gemini.ts             # Logic DOM observer & input listener cho Gemini
│   ├── composables/
│   │   └── useSettings.ts        # Đọc/ghi & sync real-time chrome.storage.sync
│   ├── content/
│   │   ├── index.ts              # Khởi tạo Shadow DOM & mount Vue App
│   │   ├── style.css             # Tailwind entry cho Shadow DOM
│   │   └── App.vue               # Widget nhân vật + Speech Bubble + Hover Toolbar
│   └── popup/
│       ├── index.html
│       ├── main.ts
│       ├── style.css             # Tailwind entry cho Popup
│       └── Popup.vue             # Giao diện cài đặt + Preview 5 trạng thái
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── vite.config.ts
```

---

## 5. Lộ trình triển khai (Implementation Roadmap)

### Phase 1: Khởi tạo dự án & Hạ tầng MV3
- Khởi tạo `package.json` với Vue 3, TypeScript, Tailwind CSS, `@iconify/vue`, Vite và `@crxjs/vite-plugin`.
- Cấu hình `tsconfig.json`, `vite.config.ts` và `manifest.config.ts` (permissions: `storage`, host_permissions: `https://gemini.google.com/*`).
- Viết `src/content/index.ts` tạo phần tử host, gắn `ShadowRoot`, inject Tailwind CSS và mount thử `App.vue` lên `gemini.google.com`.

### Phase 2: State Machine & Gemini Adapter
- Định nghĩa type `CompanionState = 'idle' | 'user_typing' | 'thinking' | 'writing' | 'done'`.
- Xây dựng `stateMachine.ts` xử lý chuyển trạng thái, debounce `user_typing` và auto-reset `done`.
- Khảo sát DOM thực tế của `gemini.google.com` và hoàn thiện `adapters/gemini.ts` với `MutationObserver` được throttle.

### Phase 3: Giao diện Companion Widget (`content/App.vue`)
- Preload và hiển thị 5 file GIF tương ứng với state hiện tại.
- Thêm hiệu ứng chuyển cảnh nhẹ (fade/scale bằng CSS/Tailwind).
- Làm tính năng kéo thả (Draggable) hoặc neo góc + Hover Toolbar sử dụng icon từ `@iconify/vue`.
- Thêm Speech Bubble (tùy chọn ẩn/hiện).

### Phase 4: Popup Cài đặt (`popup/Popup.vue`)
- Thiết kế UI gọn đẹp bằng Tailwind CSS + `@iconify/vue`.
- Các tùy chọn: Bật/tắt Extension, Vị trí hiển thị, Kích thước (S/M/L), Bật/tắt Speech Bubble, Độ mờ khi nghỉ.
- Thêm khu vực **State Preview** nhỏ trong popup để người dùng bấm xem thử 5 biểu cảm của nhân vật.

### Phase 5: Kiểm thử & Tối ưu
- Kiểm tra trên `gemini.google.com` ở cả **Light mode** và **Dark mode**.
- Kiểm tra các edge-case: chuyển cuộc trò chuyện mới, dừng câu trả lời giữa chừng (Stop generating), gõ tiếng Việt (IME/composition), mở nhiều tab Gemini cùng lúc.
- Build bản production (`npm run build`) và load unpacked vào Chrome để nghiệm thu.
