# MinhPhe studio — Trạm AI Cá Nhân Chạy Thẳng Trên Máy Tính 100% Offline

Hệ thống AI cục bộ hoàn toàn **miễn phí, mã nguồn mở, không cần Wi-Fi** sau khi cài đặt, được thiết kế **độc lập (Portable)** nằm gọn trong một thư mục (mặc định `D:\AI_Models`) — **không cài đè vào ổ `C:` hệ thống**.

Hệ thống tập trung tối ưu cho **lập trình các dự án lớn (Web, Mobile App, Game 2D & 3D)**, phân tích suy luận sâu, đọc ảnh giao diện UI/lỗi, tích hợp VS Code Copilot offline và tạo hình ảnh asset cho Game/Web/App.

---

## ✨ Tính Năng Nổi Bật

* **🌐 Web AI Studio 100% Offline (`Studio_Web_UI/`)**: Giao diện web hiện đại không phụ thuộc thư viện bên ngoài (chạy bằng Node.js chuẩn, không cần `npm install`), gồm:
  * **Phòng Lập Trình, Phân Tích & Đọc Ảnh**: Chuyển đổi nhanh các mô hình theo nhóm, hiển thị hộp suy nghĩ `<think>`, sao chép/tải file code 1 chạm, dán ảnh màn hình lỗi hoặc bản vẽ UI bằng `Ctrl + V`.
  * **Xưởng Vẽ AI Offline (Game / App / Web)**: Tích hợp nút **✨ Dịch Tiếng Việt → Prompt Anh** bằng AI cục bộ và chế độ **🔁 Seamless Texture (`--circular`)** tạo vật liệu 3D lặp không viền cho Unity / Godot / Unreal.
  * **Quản lý VRAM thông minh**: Tự động giải phóng VRAM LLM trước khi vẽ ảnh để chạy mượt trên GPU 8 GB VRAM.
* **🔌 Tích hợp VS Code Copilot Offline**: Có sẵn cấu hình `Continue` (`cau_hinh_vscode_continue.json`) kết hợp mô hình Autocomplete siêu tốc + Embedding đọc hiểu toàn bộ thư mục dự án (`@codebase`).
* **📦 Thiết kế Portable sạch 100%**: Mọi biến môi trường (`USERPROFILE`, `OLLAMA_MODELS`, `TEMP`, `LOGS`) đều được cô lập trong thư mục dự án.

---

## 📂 Cấu Trúc Thư Mục & Phân Nhóm Mô Hình

| Thư mục / Nhóm | Mô hình AI | Chuyên môn & Hiệu năng thực tế (RTX 5060 8GB + 32GB RAM) |
| :--- | :--- | :--- |
| **`01_Mo_Hinh_Lap_Trinh_Web_App_Game/`** | `coder-game-2d3d:7b`<br>`coder-web-app:7b`<br>`qwen2.5-coder:7b`<br>`qwen2.5-coder:14b`<br>`qwen2.5-coder:1.5b` | **Ưu tiên #1 — Lập trình dự án lớn:**<br>• **Game 2D/3D (16K ctx):** Unity C#, Godot 4, Unreal C++, Shader (~73.5 tok/s)<br>• **Web & App (16K ctx):** React/Next.js, Node.js, Flutter, SQL (~75.2 tok/s)<br>• **Kiến trúc sư 14B:** Thiết kế module lớn, refactor sâu<br>• **1.5B:** Gợi ý code tức thì (< 0.1s) cho VS Code |
| **`02_Mo_Hinh_Phan_Tich_Suy_Luan/`** | `deepseek-r1:8b` | **Phân tích & Suy luận sâu (~68.3 tok/s):** Debug lỗi khó, thiết kế hệ thống, toán 3D vector/quaternion & vật lý Game |
| **`03_Mo_Hinh_Da_Phuong_Thuc_Doc_Anh/`** | `qwen3.5:4b`<br>`gemma4:e4b` | **Đọc ảnh UI/Lỗi & Trợ lý Đa năng (~96.6 tok/s):** Chuyển ảnh thiết kế UI thành code, đọc ảnh báo lỗi, viết GDD/PRD tiếng Việt |
| **`04_Mo_Hinh_Tao_Hinh_Anh_Game_Web/`** | `DreamShaper 8`<br>*(Vulkan Tensor Cores)* | **Tạo hình ảnh Offline (~4s/ảnh 512×512):** Sprite 2D, Icon RPG, Seamless 3D Texture, Icon App, Web Banner |
| **`05_Mo_Hinh_Doc_Codebase_Du_An_Lon/`** | `nomic-embed-text` | **Codebase RAG:** Lập chỉ mục hàng trăm file mã nguồn cho dự án lớn trong VS Code |

> **Ảnh mẫu tạo hoàn toàn Offline trên RTX 5060 bằng DreamShaper 8:**
>
> ![Demo RPG Crystal Sword Icon](04_Mo_Hinh_Tao_Hinh_Anh_Game_Web/Output_Images/Demo_RPG_Crystal_Sword_Icon.png)

---

## 🛠️ Cài Đặt Trên Máy Mới (Sau Khi Clone Git)

> *Lưu ý: Do giới hạn file 100 MB của GitHub, các trọng số mô hình (~30 GB) và file nhị phân (`Runtime/`, `Kho_Du_Lieu_Models/`, `*.safetensors`) được loại trừ trong `.gitignore`.*

1. Clone kho mã nguồn về ổ đĩa mong muốn (khuyên dùng `D:\AI_Models`):
   ```bash
   git clone https://github.com/Nguyen-Minh123/AI_LOCAL.git D:\AI_Models
   ```
2. Yêu cầu có sẵn **Node.js** trên máy. Nhấp đúp chạy file **`CAI_DAT_TU_DONG.bat`** (cần có mạng 1 lần duy nhất) để tự động tải động cơ Portable và toàn bộ 9 cấu hình mô hình + DreamShaper 8.
3. Sau khi cài xong, ngắt mạng hoàn toàn và dùng mãi mãi!

---

## ▶️ Cách Sử Dụng

* **Mở Ứng Dụng Desktop Độc Lập (Khuyên dùng — giống Antigravity):** Nhấp đúp **`MinhPhe_Studio.exe`** (có thể chuột phải → **Pin to taskbar** để ghim ra thanh tác vụ). Cửa sổ ứng dụng nền đen riêng sẽ mở ra không có thanh địa chỉ trình duyệt, hỗ trợ **Workspace Agent** đọc/tạo/sửa file dự án & chạy Terminal cục bộ; khi đóng cửa sổ App, hệ thống **tự động tắt toàn bộ AI ngầm** để giải phóng 100% RAM và card RTX 5060.
* **Mở Bằng Trình Duyệt Thường:** Nhấp đúp `KHOI_DONG_AI_STUDIO.bat` → mở tại `http://127.0.0.1:3080`.
* **Chat Nhanh Trong Terminal:** Nhấp đúp `CHAT_NHANH_TERMINAL.bat` hoặc các file `.bat` trong từng thư mục nhóm `01`–`04`.
* **Tắt Thủ Công Mọi Tiến Trình AI:** Nhấp đúp `TAT_TAT_CA_AI.bat`.
* **Xem Hướng Dẫn Chi Tiết Offline:** Mở `HUONG_DAN_SU_DUNG.html` hoặc `HUONG_DAN_SU_DUNG.md`.
