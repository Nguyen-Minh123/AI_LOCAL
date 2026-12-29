# 🚀 HƯỚNG DẪN SỬ DỤNG TRẠM AI CỤC BỘ 100% OFFLINE (`D:\AI_Models`)

Hệ thống AI cá nhân này đã được thiết kế và cài đặt **độc lập 100% bên trong thư mục `D:\AI_Models`**, tối ưu riêng cho phần cứng máy tính của bạn (**Intel Core i5-14600K • NVIDIA GeForce RTX 5060 8GB VRAM • 32GB RAM**).

* **Không cần Wi-Fi / Internet:** Sau khi cài xong, bạn có thể rút dây mạng / tắt Wi-Fi hoàn toàn và sử dụng vĩnh viễn.
* **Không tốn bất kỳ chi phí nào:** Toàn bộ mô hình đều là mã nguồn mở miễn phí, không giới hạn số lượt hỏi hay số lượng ảnh vẽ.
* **An toàn & Sạch tuyệt đối:** Không cài đè vào ổ `C:` hệ thống, không đụng tới bất kỳ thư mục nào khác trên ổ `D:`.

---

## 1. Cách Khởi Động & Tắt Hệ Thống (Chỉ 1 Cú Nhấp Chuột)

Mở thư mục `D:\AI_Models`, bạn sẽ thấy 3 file điều khiển chính:

1. **`KHOI_DONG_AI_STUDIO.bat` (Khuyên dùng hàng ngày):**
   * Nhấp đúp chuột vào file này.
   * Hệ thống sẽ tự bật động cơ GPU RTX 5060 ngầm và tự mở trình duyệt vào địa chỉ cục bộ `http://127.0.0.1:3080` (hoạt động không cần mạng).
   * Tại đây bạn có đầy đủ: **Khung Chat Lập trình/Phân tích**, **Đính kèm/Dán ảnh UI**, **Xưởng Vẽ AI Offline**, và **Lưu lịch sử dự án**.
2. **`CHAT_NHANH_TERMINAL.bat`:**
   * Dành cho lúc bạn muốn bật nhanh cửa sổ dòng lệnh đen gọn nhẹ, gõ số `1`–`7` để chọn mô hình và hỏi đáp trực tiếp.
3. **`TAT_TAT_CA_AI.bat`:**
   * Khi bạn code xong và muốn chơi game 3D nặng cần dùng 100% sức mạnh card RTX 5060, chỉ cần nhấp đúp file này để tắt toàn bộ AI chạy ngầm và giải phóng sạch RAM + VRAM.

---

## 2. Bảng Phân Loại Các Mô Hình AI Theo Đúng Chuyên Môn

Khi sử dụng trên Web AI Studio (hoặc Terminal), bạn hãy chọn mô hình tương ứng với công việc để đạt hiệu quả cao nhất:

### 💻 Nhóm 1: Chuyên Lập Trình Dự Án Lớn — Web, App, Game 2D/3D (`01_Mo_Hinh_Lap_Trinh_Web_App_Game`)
| Tên mô hình | Dung lượng | Chuyên môn & Khi nào nên chọn |
| :--- | :--- | :--- |
| **`qwen2.5-coder:7b`** | 4.7 GB | **Code đa năng tốc độ cực nhanh** (chạy 100% trên VRAM RTX 5060, ~60-80 từ/giây). Dùng viết hàm, sửa code nhanh mọi ngôn ngữ (JS/TS, Python, C#, C++, Dart, SQL...). |
| **`coder-game-2d3d:7b`** | *Dùng chung lõi 7B* | **Chuyên gia Làm Game 2D & 3D** (Ngữ cảnh rộng 16K). Đã nạp sẵn kiến trúc chuẩn cho **Unity (C#, Shader, ECS)**, **Godot 4 (GDScript/C#)**, **Unreal (C++)**, **Three.js / Phaser**. Tự động ưu tiên code tối ưu FPS. |
| **`coder-web-app:7b`** | *Dùng chung lõi 7B* | **Chuyên gia Full-Stack Web & App** (Ngữ cảnh rộng 16K). Chuyên trị **React, Next.js, Vue, Node.js, FastAPI, Flutter, React Native, SQL**, thiết kế API và Clean Architecture. |
| **`qwen2.5-coder:14b`** | 9.0 GB | **Kiến trúc sư Dự án lớn (14 Tỷ tham số)**. Phối hợp cả RTX 5060 + 32GB RAM. Tốc độ chậm hơn bản 7B một chút nhưng thông minh vượt trội khi thiết kế hệ thống nhiều file hoặc refactor module lớn. |
| **`qwen2.5-coder:1.5b`** | 0.98 GB | **Gợi ý code tức thì (< 0.1 giây)**. Dùng riêng cho tính năng tự động điền code (Tab-Autocomplete) trong VS Code. |

### 🧠 Nhóm 2: Phân Tích, Suy Luận Sâu & Toán Game 3D (`02_Mo_Hinh_Phan_Tich_Suy_Luan`)
* **`deepseek-r1:8b` (5.2 GB):** Mô hình tự suy nghĩ từng bước trước khi trả lời (hiển thị trong hộp *"💭 Quá trình AI suy luận"*).
  * **Khi nào dùng:** Khi gặp bug hóc búa tìm mãi không ra, khi cần tính toán **vật lý/toán 3D trong Game** (vector, góc xoay quaternion, raycast, tìm đường A*), hoặc cần phân tích ưu/nhược điểm kiến trúc trước khi bắt tay code dự án lớn.

### 👁️ Nhóm 3: Đọc Hiểu Hình Ảnh UI / Lỗi & Trợ Lý Đa Năng (`03_Mo_Hinh_Da_Phuong_Thuc_Doc_Anh`)
* **`qwen3.5:4b` (3.3 GB):** Có khả năng nhìn và đọc hiểu hình ảnh cực nhạy.
  * **Mẹo cực hay cho lập trình:** Chụp ảnh màn hình báo lỗi (`Win + Shift + S`), quay lại trang Web AI Studio và nhấn **`Ctrl + V`** để dán thẳng ảnh vào ô chat -> AI sẽ đọc ảnh lỗi và viết code sửa ngay! Hoặc gửi ảnh mẫu giao diện Web/App để AI chuyển thành code HTML/CSS/Flutter.
* **`gemma4:e4b` (6.6 GB):** Mô hình đa phương thức mới của Google. Rất giỏi giao tiếp tiếng Việt tự nhiên, đọc ảnh, lên ý tưởng kịch bản Game (GDD), lời thoại nhân vật NPC, viết tài liệu dự án.

### 🎨 Nhóm 4: Tạo Hình Ảnh Offline Cho Game, App & Web (`04_Mo_Hinh_Tao_Hinh_Anh_Game_Web`)
* **`DreamShaper 8` (2.13 GB) + Động cơ `stable-diffusion.cpp Vulkan`:**
  * Mở tab **"🎨 Xưởng Vẽ AI (Game / App / Web)"** trên giao diện Web AI Studio.
  * **Hỗ trợ tiếng Việt:** Bạn có thể gõ ý tưởng bằng tiếng Việt (ví dụ: *"thanh kiếm băng phát sáng phong cách icon game RPG nền tối"*), bấm nút **`✨ Dịch Tiếng Việt → Prompt Anh`**, rồi bấm **`🎨 Vẽ Hình Ảnh Ngay`**.
  * **Tính năng đặc biệt cho làm Game 2D/3D:** Đánh dấu ô **`🔁 Seamless Texture`** khi vẽ mặt đất, cỏ, tường gạch, kim loại... Ảnh tạo ra sẽ ghép nối liền mạch không có đường viền khi đưa vào Material 3D của Unity / Godot / Unreal!
  * Tất cả ảnh vẽ ra được lưu vĩnh viễn tại: `D:\AI_Models\04_Mo_Hinh_Tao_Hinh_Anh_Game_Web\Output_Images\`.

### 📚 Nhóm 5: Đọc Hiểu Toàn Bộ Codebase Dự Án Lớn (`05_Mo_Hinh_Doc_Codebase_Du_An_Lon`)
* **`nomic-embed-text` (274 MB):** Mô hình nhúng vector giúp AI đọc và tìm kiếm xuyên suốt hàng trăm file trong thư mục dự án khi kết nối với VS Code.

---

## 3. Cách Kết Nối Vào VS Code Để Làm Dự Án Lớn (Như GitHub Copilot Miễn Phí)

Khi dự án Web, App hoặc Game của bạn lớn dần lên hàng chục thư mục:
1. Bật `D:\AI_Models\KHOI_DONG_AI_STUDIO.bat` để động cơ AI sẵn sàng ở cổng `http://127.0.0.1:11434`.
2. Mở phần mềm **VS Code**, cài tiện ích mở rộng miễn phí tên là **Continue** (hoặc **Cline** / **Roo Code**).
3. Trong phần cài đặt `config.json` của Continue, mở file đã cấu hình sẵn tại:
   `D:\AI_Models\05_Mo_Hinh_Doc_Codebase_Du_An_Lon\cau_hinh_vscode_continue.json`
   và sao chép toàn bộ nội dung dán đè vào.
4. Ngay lập tức bạn sẽ có:
   * Tự động gợi ý dòng code khi đang gõ bằng `qwen2.5-coder:1.5b`.
   * Hỏi đáp trực tiếp trên toàn bộ thư mục dự án bằng lệnh `@codebase` (sử dụng `nomic-embed-text` + `coder-game-2d3d` / `coder-web-app`) hoàn toàn Offline!

---

## 4. Tích Hợp AI Trực Tiếp Vào Game / App Của Bạn (Local API)

Nếu bạn làm Game có NPC trò chuyện thông minh bằng AI hoặc viết App có tính năng trợ lý riêng, bạn có thể gọi thẳng API chuẩn OpenAI ngay trên máy:
* **API Endpoint:** `http://127.0.0.1:11434/v1/chat/completions`
* **API Key:** `ollama` *(không cần tài khoản, không tốn tiền)*
* **Tên Model:** `qwen2.5-coder:7b`, `gemma4:e4b`, `deepseek-r1:8b`, v.v.
