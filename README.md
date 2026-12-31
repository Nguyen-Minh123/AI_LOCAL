# MinhPhe studio — Trạm AI Cá Nhân Chạy Thẳng Trên Máy Tính 100% Offline

Hệ thống AI cục bộ hoàn toàn **miễn phí, mã nguồn mở, không cần Wi-Fi** sau khi cài đặt, được thiết kế **độc lập (Portable)** nằm gọn trong một thư mục (mặc định `D:\AI_Models`) — **không cài đè vào ổ `C:` hệ thống**.

Hệ thống tập trung tối ưu cho **lập trình các dự án lớn (Web, Mobile App, Game 2D & 3D)**, phân tích suy luận sâu, đọc ảnh giao diện UI/lỗi, tích hợp VS Code Copilot offline và tạo hình ảnh asset cho Game/Web/App.

---

## ✨ Tính Năng Nổi Bật

* **🚀 MinhPhe studio — Google Antigravity App (2.x) Clone (`Antigravity_IDE/`):** Ứng dụng desktop hội thoại AI Agentic (không phải IDE kiểu VS Code cũ), xây dựng bằng **Electron 35 + React 19 + TypeScript + Vite + Tailwind CSS + SQLite (`node:sqlite`)**, 100% cô lập trên ổ `D:`:
  * **Bố cục chuẩn Antigravity App:** Thanh bên trái (`+ New Conversation`, `Automations`, `Plugins`, **cây `Projects` mở rộng chứa nhiều cuộc hội thoại con**, sắp xếp hội thoại **Ghim** lên đầu, nút hover nhanh **Ghim / Xóa / Đổi tên / Fork / Split Right** và cài quyền **Turbo** riêng cho từng dự án), thanh tiêu đề breadcrumb `<project> / <Conversation Title>`, khung trò chuyện ở giữa với thanh nhập bo tròn (`Ask anything, @ to mention, / for actions`), nút chọn **Model** (nổi bật **`Auto (Multi-Model)`**) & chính sách **`Request Review / Auto / Turbo (Run all commands without restrictions) / Plan Only`** kèm nhãn `From settings`.
  * **Auto (Multi-Model Orchestrator — `multiModelCoordinator.ts`):** Tự động phân tích yêu cầu & cấu trúc thư mục dự án, điều phối **nhiều model chuyên biệt chạy song song** (`OLLAMA_NUM_PARALLEL=2`, `OLLAMA_MAX_LOADED_MODELS=2`):
    * *Phân tích thư mục / đa phương thức:* Chạy song song **Qwen 3.5 Vision** (đọc/OCR ảnh) + **Gemma 4 E4B** (đọc PDF/DOCX/XLSX/PPTX) + **Coder 7B** (phân tích mã nguồn) rồi tổng hợp thành 1 báo cáo thống nhất.
    * *Xây dựng dự án phức tạp:* Chạy song song **DeepSeek-R1 8B** (kiến trúc/kế hoạch) + **Web/App 16K hoặc Game 2D/3D 16K** (spec giao diện/gameplay) rồi bàn giao cho Lead Builder gọi tool tạo file thật.
    * *Tác vụ đơn lẻ:* Định tuyến tức thì sang đúng model chuyên môn (1.5B, 7B, Game 16K, Web 16K, Vision, Reasoning, Gemma 4).
  * **Overview Panel (góc phải khung chat, `Ctrl+Alt+O`):** Truy cập nhanh `Review` (`+added -deleted`), `Files`, `Terminal`, `Browser`, `Plugins`, `Subagents`, `Artifacts` và `Modified Files`.
  * **Side Panel đa tab (`Ctrl+Shift+B`, hỗ trợ Maximize `Ctrl+Shift+M`):**
    * **`Review`**: xem diff Git xanh/đỏ theo dòng, `Stage`/`Unstage`/`Discard`, **bình luận trực tiếp từng dòng** đính kèm vào chat, và hộp **`Commit / Amend / Push`**.
    * **`Files`**: duyệt cây dự án, sửa code offline với Monaco Editor, xem tài liệu PDF/DOCX/XLSX/PPTX (`Quote` vào chat) và ảnh kèm **Qwen 3.5 Vision OCR**.
    * **`Terminal`**: PowerShell / CMD đa phiên thực tế (`@xterm/xterm`).
    * **`Browser`**: `<webview>` tích hợp + Preview Server `127.0.0.1:3099`, chụp ảnh thành Artifact và **AI Inspect**.
    * **`Artifacts`**: xem `Implementation Plan` (có nút **Proceed**), `Walkthrough`, `Screenshots`.
  * **Automations & Plugins:** Lập lịch chạy prompt định kỳ nền, quản lý `Skills` / `Rules`, Starter Packs, **DreamShaper 8 Offline Image Studio** và cấu hình VS Code Continue.
  * **Đa nhà cung cấp AI & Bảo mật:** Chạy offline qua **Ollama (9 model RTX 5060)** hoặc kết nối **Gemini, Claude, OpenAI, OpenAI-Compatible** với API Key mã hóa **Windows DPAPI (`safeStorage`)** trong SQLite.
  * **Giao diện:** Hỗ trợ **Antigravity Dark (`#09090B`)**, **Antigravity Light (`#FFFFFF`)**, **OLED Black**, **VI / EN**, và **Split View** 2 cuộc trò chuyện song song.
* **🌐 Web AI Studio dự phòng (`Studio_Web_UI/`):** Giao diện web nhẹ không phụ thuộc thư viện bên ngoài (Node.js thuần), vẫn giữ nguyên đầy đủ tính năng cũ.
* **🔌 Tích hợp VS Code Copilot Offline:** Có sẵn cấu hình `Continue` (`cau_hinh_vscode_continue.json`) kết hợp mô hình Autocomplete siêu tốc + Embedding đọc hiểu toàn bộ thư mục dự án (`@codebase`).
* **📦 Thiết kế Portable sạch 100%:** Mọi biến môi trường (`USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `OLLAMA_MODELS`, `TEMP`, `ElectronData`, `SQLite`) đều được cô lập trong `D:\AI_Models`.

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

* **Mở Ứng Dụng Desktop Antigravity IDE (Khuyên dùng):** Nhấp đúp **`MinhPhe_Studio.exe`** (hoặc `KHOI_DONG_ANTIGRAVITY_IDE.bat`). Khi đóng cửa sổ App, hệ thống **tự động tắt toàn bộ tiến trình AI ngầm và Terminal** để giải phóng 100% RAM và card RTX 5060.
* **Build lại Antigravity IDE (nếu chỉnh sửa mã nguồn):** Vào `D:\AI_Models\Antigravity_IDE` và chạy `npm run build`.
* **Mở Bản Web Dự Phòng:** Nhấp đúp `KHOI_DONG_AI_STUDIO.bat` → mở tại `http://127.0.0.1:3080`.
* **Chat Nhanh Trong Terminal:** Nhấp đúp `CHAT_NHANH_TERMINAL.bat` hoặc các file `.bat` trong từng thư mục nhóm `01`–`04`.
* **Tắt Thủ Công Mọi Tiến Trình AI:** Nhấp đúp `TAT_TAT_CA_AI.bat`.
* **Xem Hướng Dẫn Chi Tiết Offline:** Mở `HUONG_DAN_SU_DUNG.html` hoặc `HUONG_DAN_SU_DUNG.md`.
