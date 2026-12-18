# Plan: Remine Android App & Tái cấu trúc Monorepo

Tài liệu thiết kế kế hoạch mở rộng **Remine** thành ứng dụng Android (dùng cá nhân / sideload `.apk`) sử dụng **Vue 3 + TypeScript + Tailwind CSS + `@iconify/vue` + Capacitor**, đồng thời tái cấu trúc lại repository để tách biệt rõ **Chrome Extension** và **Android App**.

---

## 1. Mục tiêu & Tầm nhìn

- **Mục tiêu:** Biến Remine từ một Chrome Extension chỉ chạy trên trình duyệt thành **ứng dụng đồng hành trên Android**, có khả năng hiện nhân vật nổi (floating companion) và phản ứng theo thời gian thực khi người dùng **nhập/nhắn tin** (Zalo, Messenger, Telegram...) hoặc **chat với AI** (Gemini, ChatGPT...).
- **Phạm vi sử dụng:** Ứng dụng cá nhân (sideload `.apk`), không bị ràng buộc bởi quy trình kiểm duyệt `AccessibilityService` của Google Play Store.
- **Tái cấu trúc repo:** Tách thành 2 thư mục độc lập (`extension/` và `app/`), dùng chung bộ `assets/` (hoặc `shared/`) để không bị trùng lặp tài nguyên.

---

## 2. Đề xuất Tái cấu trúc Thư mục (Monorepo Structure)

Di chuyển toàn bộ source code Chrome Extension hiện tại vào `extension/`, tạo mới `app/` cho dự án Capacitor, và đưa `assets/` ra dùng chung:

```text
remine/
├── design-note/                  # Tài liệu thiết kế & kế hoạch
│   ├── begin.md
│   ├── plan.md                   # Plan gốc của Chrome Extension
│   └── android-app-plan.md       # Tài liệu này
├── shared/                       # (Khuyên dùng) Tài nguyên & logic thuần dùng chung
│   ├── assets/                   # 5 file GIF hiện có (waiting, user_typing, thinking, writing, done)
│   └── core/                     # Types & State Machine thuần TS (không phụ thuộc Chrome/Android API)
│       ├── companion.ts
│       └── stateMachine.ts
├── extension/                    # Toàn bộ dự án Chrome Extension (MV3) hiện tại
│   ├── src/
│   │   ├── adapters/
│   │   ├── composables/
│   │   ├── content/
│   │   ├── core/
│   │   ├── popup/
│   │   └── manifest.config.ts
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   └── tsconfig.json
└── app/                          # Dự án Android App mới (Vue 3 + TS + Tailwind + Capacitor)
    ├── src/
    │   ├── components/           # UI components (PermissionCard, AppPicker, CompanionPreview...)
    │   ├── composables/          # useCompanionSettings, usePermissions, useNativeBridge
    │   ├── plugins/              # TypeScript interface cho Capacitor Custom Plugin
    │   ├── views/                # HomeView, AppsWhitelistView, CustomizeView, DebugView
    │   ├── App.vue
    │   └── main.ts
    ├── android/                  # Native Android project (do `npx cap add android` sinh ra)
    │   └── app/src/main/java/.../
    │       ├── plugin/           # RemineCompanionPlugin.kt (cầu nối Capacitor <-> Native)
    │       ├── service/
    │       │   ├── RemineAccessibilityService.kt  # Bắt sự kiện gõ phím & trạng thái app
    │       │   └── RemineOverlayService.kt        # ForegroundService vẽ GIF nổi (WindowManager)
    │       ├── detector/         # AppDetector theo packageName (Zalo, Messenger, Gemini, ChatGPT...)
    │       └── state/            # StateMachine.kt (port từ stateMachine.ts để chạy nền 24/7)
    ├── capacitor.config.ts
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    └── tsconfig.json
```

> [!NOTE]
> Khi di chuyển code Extension vào `extension/`, cần cập nhật lại đường dẫn tham chiếu `assets/` (copy vào `public/assets` khi build hoặc cấu hình Vite alias tới `../shared/assets`) và kiểm tra lại script `npm run build` / `npm test` trong `extension/`.

---

## 3. Kiến trúc Công nghệ (Tech Stack cho `app/`)

### 3.1. Lớp Giao diện & Cấu hình (WebView Layer)
- **Framework:** Vue 3 (`<script setup lang="ts">`, Composition API)
- **Ngôn ngữ:** TypeScript
- **Styling:** Tailwind CSS (thiết kế mobile-first, hỗ trợ Dark/Light mode)
- **Icons:** `@iconify/vue` (dùng cho thanh điều hướng, trạng thái quyền, danh sách app, nút điều khiển)
- **Runtime đóng gói:** Capacitor (Android)

### 3.2. Lớp Chạy nền & Hiển thị nổi (Native Android Layer)
> [!IMPORTANT]
> **Lưu ý kiến trúc quan trọng với Capacitor:**
> WebView của Capacitor chỉ chạy khi người dùng đang mở app `Remine`. Khi người dùng chuyển sang Zalo, Messenger hay Gemini, hệ điều hành có thể tạm dừng WebView và WebView cũng không thể tự vẽ đè lên app khác.
> Vì vậy, **Vue 3 + Capacitor** đóng vai trò là **Control Center (Trung tâm điều khiển & cài đặt)**, còn **Floating GIF + Bắt sự kiện gõ/nhắn** sẽ chạy ở tầng **Native Kotlin** thông qua một **Capacitor Custom Plugin**.

Các thành phần Native cần thiết:
1. **`RemineCompanionPlugin.kt` (Capacitor Plugin):**
   - Kiểm tra & mở màn hình xin quyền (`SYSTEM_ALERT_WINDOW`, `AccessibilityService`, `Ignore Battery Optimization`).
   - Nhận cấu hình từ Vue 3 (bật/tắt, vị trí, kích thước, opacity, danh sách `packageName` được phép hiện, bật/tắt speech bubble) và lưu vào `SharedPreferences`.
   - Khởi động / dừng `RemineOverlayService`.
   - Lấy danh sách app đã cài trên máy (`PackageManager`) để hiển thị lên UI Vue 3 cho người dùng tích chọn.
2. **`RemineAccessibilityService.kt` (Bắt trạng thái nhập/nhắn):**
   - Lắng nghe `TYPE_WINDOW_STATE_CHANGED`: nhận biết `packageName` đang ở foreground (chỉ bật companion nếu nằm trong whitelist).
   - Lắng nghe `TYPE_VIEW_TEXT_CHANGED`: phát hiện người dùng đang gõ chữ (`user_typing`) trong ô nhập liệu (`isEditable == true`).
   - Lắng nghe `TYPE_WINDOW_CONTENT_CHANGED` (có debounce/throttle): dùng cho các detector riêng như Gemini/ChatGPT app (`thinking`, `writing`, `done`) hoặc phát hiện gửi tin nhắn (ô nhập liệu về rỗng ngay sau khi gõ / bấm nút Send).
3. **`RemineOverlayService.kt` (`ForegroundService` + `WindowManager`):**
   - Hiển thị cửa sổ nổi với `TYPE_APPLICATION_OVERLAY` và cờ `FLAG_NOT_FOCUSABLE` (để không cướp focus bàn phím khi đang gõ).
   - Render GIF mượt mà bằng thư viện **Coil** (`coil-gif`) hoặc **Glide**, kèm Speech Bubble nhỏ phía trên.
   - Hỗ trợ kéo thả tự do, lưu tọa độ, và tự động dịch vị trí khi bàn phím ảo bật lên.

---

## 4. Trạng thái & Hành vi trên Android

Kế thừa 5 trạng thái từ [companion.ts](file:///e:/project/remine/src/types/companion.ts#L1) và mở rộng ngữ cảnh cho nhắn tin:

| State | Asset | Kích hoạt trên App Nhắn tin (Zalo, Messenger...) | Kích hoạt trên App AI (Gemini, ChatGPT...) |
| :--- | :--- | :--- | :--- |
| `idle` | `waiting_user_input.gif` | Mở app chat nhưng chưa gõ | Chờ nhập prompt |
| `user_typing` | `user_typing.gif` | Đang gõ vào ô nhập tin nhắn | Đang gõ prompt |
| `thinking` | `ai_thingking.gif` | *(Không dùng hoặc dùng khi đang tải/gửi file)* | Thấy nút *Stop* / trạng thái *"Thinking"* xuất hiện |
| `writing` | `ai_typing.gif` | *(Tùy chọn: có thể map khi thấy đối phương đang trả lời)* | Nội dung câu trả lời thay đổi liên tục |
| `done` | `ai_complete_answer.gif` | Vừa gửi tin nhắn xong (giữ ~2s rồi về `idle`) | Nút *Stop* biến mất / AI trả lời xong |

---

## 5. Thiết kế các màn hình trong Vue 3 (`app/src/`)

1. **Dashboard / Home (`HomeView.vue`):**
   - Nút gạt Bật/Tắt Remine Companion.
   - Card kiểm tra trạng thái 3 quyền bắt buộc (Hiển thị trên app khác, Trợ năng, Tối ưu pin) với nút bấm nhảy thẳng tới phần Cài đặt tương ứng trên Android.
   - Khung **Preview trực tiếp** 5 trạng thái nhân vật.
2. **Chọn App áp dụng (`AppsWhitelistView.vue`):**
   - Hiển thị danh sách app đã cài trên điện thoại (lấy từ Capacitor Plugin), có thanh tìm kiếm và toggle bật/tắt (mặc định gợi ý Messenger, Zalo, Telegram, Gemini, ChatGPT).
   - Tùy chọn bật **"Global Typing Mode"** (hiện nhân vật ở mọi ô gõ chữ trên hệ thống).
3. **Tùy biến giao diện (`CustomizeView.vue`):**
   - Kích thước (`Small` / `Medium` / `Large`), độ mờ khi `idle` (`idleOpacity`), bật/tắt `Speech Bubble`.
   - Nút đặt lại vị trí mặc định nếu lỡ kéo nhân vật ra sát mép màn hình.
4. **Debug / Log trạng thái (`DebugView.vue` - dành cho dev):**
   - Hiển thị sự kiện `packageName` và `CompanionState` gần nhất để dễ tinh chỉnh detector cho từng app mới.

---

## 6. Lộ trình triển khai (Roadmap)

### Phase 1: Tái cấu trúc Monorepo
- [x] Tạo thư mục `extension/` và di chuyển toàn bộ dự án Chrome Extension hiện tại vào đó.
- [x] Tách `assets/` (và cân nhắc `shared/core/`) ra ngoài để dùng chung.
- [x] Kiểm tra `npm run build`, `npm run typecheck`, `npm test` trong `extension/` hoạt động bình thường sau khi di chuyển.

### Phase 2: Khởi tạo `app/` (Vue 3 + Tailwind + Capacitor)
- [ ] Khởi tạo project Vite + Vue 3 + TypeScript + Tailwind CSS + `@iconify/vue` trong `app/`.
- [ ] Cài đặt `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` và chạy `npx cap add android`.
- [ ] Xây dựng UI Dashboard, Permissions Checklist, Customize và Preview bằng Vue 3.

### Phase 3: Capacitor Native Plugin & Overlay Service
- [ ] Viết `RemineCompanionPlugin.kt` kết nối Vue 3 với Android Native.
- [ ] Viết `RemineOverlayService.kt` (`ForegroundService` + `WindowManager` + Coil GIF) hỗ trợ kéo thả và không cướp focus bàn phím.
- [ ] Copy bộ GIF từ `shared/assets/` vào `app/android/app/src/main/assets/` (hoặc `res/raw`) khi build.

### Phase 4: AccessibilityService & App Detectors
- [ ] Viết `RemineAccessibilityService.kt` + `StateMachine.kt` (có debounce/throttle).
- [ ] Hoàn thiện detector cho luồng **Nhắn tin** (`user_typing` $\rightarrow$ `done` khi gửi).
- [ ] Dùng Layout Inspector / log node trên máy thật để hoàn thiện detector cho **Gemini App** và **ChatGPT App**.
- [ ] Build file `.apk` cài trực tiếp lên điện thoại và tinh chỉnh trải nghiệm thực tế (né bàn phím, pin, độ nhạy).
