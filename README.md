# MinhPhe studio — Trạm AI Cá Nhân & Bản Sao Google Antigravity App (100% Portable trên ổ D:)

Ứng dụng desktop AI Agentic lấy cảm hứng từ **Google Antigravity App**, thiết kế **hai tông màu Trắng – Đen (Monochrome) mượt mà** (riêng mã nguồn trong khung code và trình soạn thảo Monaco giữ nguyên tô màu cú pháp đa sắc). Chạy **miễn phí & hoàn toàn Offline** (không cần Wi-Fi, không đụng tới ổ `C:` hệ thống), tích hợp **9 mô hình AI cục bộ tối ưu cho RTX 5060**, tạo ảnh **DreamShaper 8 (Vulkan)**, đọc phân tích tài liệu lớn (PDF, Word, Excel, PowerPoint, ZIP, ảnh Vision OCR) và hỗ trợ thêm API ngoài (Gemini, Claude, OpenAI).

> **Ảnh mẫu tạo hoàn toàn Offline trên RTX 5060 bằng DreamShaper 8:**
>
> ![Demo RPG Crystal Sword Icon](Projects/Generated_Images/Demo_RPG_Crystal_Sword_Icon.png)

---

## 📂 Cấu Trúc Thư Mục (Tối Giản Gọn Sạch)

```text
D:\AI_Models\
├── Antigravity_IDE\      # Mã nguồn ứng dụng (Electron 35 + React 19 + Monaco + xterm + SQLite)
│   ├── config\           # Modelfile.GameDev, Modelfile.WebApp, cau_hinh_vscode_continue.json
│   ├── launcher\         # Mã nguồn launcher Windows (Program.cs, build_app.ps1)
│   ├── public\           # Logo thương hiệu & icon (logo.svg, minhphe.ico, icon-256.png)
│   ├── src\              # Main process, Preload, Renderer UI, Shared types
│   └── tools\            # parse_doc.py (trích xuất PDF, DOCX, XLSX lớn, PPTX, CSV, ZIP)
├── Kho_Du_Lieu_Models\   # 9 mô hình Ollama cục bộ + DreamShaper_8_pruned.safetensors
├── Projects\             # Thư mục dự án của bạn & ảnh tạo ra (Generated_Images\)
├── Runtime\              # Động cơ chạy Portable (ollama\ + sd_vulkan\)
├── System\               # Toàn bộ dữ liệu cô lập (SQLite, ElectronData, Home, Temp, Cache)
├── CAI_DAT_TU_DONG.bat   # Cài đặt tự động khi clone về máy mới
├── CAI_DAT_TU_DONG.ps1   # Script PowerShell cài đặt toàn bộ runtime, model & build app
├── MinhPhe_Studio.exe    # Ứng dụng chính (nhấp đúp để mở ngay)
├── TAT_TAT_CA_AI.bat     # Tắt thủ công mọi tiến trình AI ngầm
└── README.md             # Tài liệu & hướng dẫn sử dụng duy nhất
```

---

## ▶️ Cách Mở & Sử Dụng Hàng Ngày

### 1. Mở ứng dụng & Chuyển giao diện Trắng / Đen
- Nhấp đúp **`MinhPhe_Studio.exe`** (chuột phải → **Pin to taskbar** để ghim lên thanh tác vụ).
- Góc dưới thanh bên trái: nhấn biểu tượng Mặt trăng / Mặt trời để chuyển mượt giữa **Monochrome Dark (`#050506`)** và **Monochrome Light (`#FFFFFF`)**; nhấn **`VI` / `EN`** để đổi ngôn ngữ; nhấn chỉ số VRAM để giải phóng bộ nhớ GPU tức thì.
- Khi đóng ứng dụng, hệ thống **tự động giải phóng tiến trình AI/VRAM**.

### 2. Quản lý Dự án (`Projects`) & Hội thoại chuyên sâu
- Nhấn biểu tượng cạnh mục **`Projects`** để mở thư mục thật trên máy bằng Windows Explorer, hoặc gõ vào ô **Lọc dự án / hội thoại** ngay phía trên để tìm tức thì.
- Mỗi dự án hiển thị **dạng cây mở rộng** chứa **nhiều cuộc hội thoại riêng biệt**:
  - Di chuột vào **tên dự án** → nhấn **`+`** tạo hội thoại mới, hoặc **`⋯`** để đặt quyền riêng (`Inherit Global`, `Request Review`, `Auto`, **`Turbo`**), mở **Files**, mở Windows Explorer hoặc gỡ dự án.
  - Di chuột vào **cuộc hội thoại** → **Ghim (`Pin`)** lên đầu, **Xóa (`Trash`)**, hoặc **`⋯`** (**Đổi tên**, **Fork**, **Chia đôi sang phải**).
- **Thao tác trực tiếp trên từng tin nhắn**:
  - Di chuột vào tin nhắn của bạn → **Sao chép** hoặc **Sửa & gửi lại (`Edit & Resend`)** từ lượt đó.
  - Dưới câu trả lời của AI → **Sao chép Markdown**, **Chạy lại (`Retry`)**, **Trích dẫn (`Quote`)**, hoặc **Fork** nhánh hội thoại.
  - Bôi đen bất kỳ đoạn văn bản/tài liệu nào rồi nhấn **`Ctrl + L`** để trích dẫn thẳng vào ô nhập chat.
  - Trên mỗi khung code đa sắc: nhấn **`Copy`**, **`Editor`** (mở trong Monaco), **`Save`** (lưu thẳng thành tệp trong dự án), **`Preview`** (xem trực tiếp HTML/SVG trong Browser) hoặc **`Run`** (chạy lệnh trong Terminal).

### 3. Lệnh nhanh Slash (`/`) & Đính kèm ngữ cảnh (`@`)
- Gõ **`@`** để đính kèm trực tiếp tệp trong dự án (hệ thống tự động đọc & nạp nội dung tệp được `@mention` vào ngữ cảnh cho AI) hoặc tham chiếu hội thoại trước.
- Gõ **`/`** để gọi nhanh các chế độ chuẩn Antigravity:
  - `/plan` — Lập **Implementation Plan** trước khi sửa tệp.
  - `/goal` — Chế độ tự hành bền bỉ (tối đa 20 bước), tự viết code, chạy kiểm thử và xác minh kết quả.
  - `/compact` — Tóm gọn lịch sử hội thoại dài để giải phóng bộ nhớ ngữ cảnh.
  - `/clear` — Làm sạch tin nhắn trong hội thoại hiện tại.
  - `/export` — Xuất toàn bộ cuộc hội thoại ra tệp Markdown (`.md`).
  - `/review`, `/browser`, `/terminal`, `/automation`, `/image`, `/fork`.

### 4. Chế độ quyền `Turbo` & Điều phối đa mô hình `Auto (Multi-Model)`
- **Quyền thực thi** (góc dưới phải ô chat):
  - **`Request Review`**: Hỏi duyệt trước khi chạy lệnh Terminal hoặc xóa tệp.
  - **`Auto`**: Tự chạy thao tác an toàn, chỉ hỏi với lệnh nguy hiểm.
  - **`Turbo`**: *Run all commands without restrictions.* — Thực thi mọi lệnh và thao tác tệp ngay không hỏi duyệt, timeout Terminal `120s`, mở rộng truy cập ngoài dự án (vẫn bảo vệ `C:\Windows`, `C:\Program Files*` và `Runtime`, `Kho_Du_Lieu_Models`, `System`).
  - **`Plan Only`**: Chỉ lập kế hoạch, không chỉnh sửa tệp trực tiếp.
- **`✨ Auto (Multi-Model)`** (mặc định đầu danh sách model):
  - Tự phân tích yêu cầu để chạy song song nhiều model chuyên biệt (**Qwen 3.5 Vision** đọc ảnh OCR + **Gemma 4 E4B / Coder 7B** tách Map-Reduce đọc từng tệp PDF, Word, Excel lớn nhiều MB, PowerPoint + **DeepSeek-R1 8B / Web 16K / Game 16K** thiết kế kiến trúc & xây dựng dự án), hiển thị huy hiệu model phối hợp và danh sách tiến độ **`Task Progress`** theo thời gian thực.

### 5. Side Panel đa năng & Khung chat nổi khi phóng to
- **`Overview` (`Ctrl + Alt + O`)**: Mở nhanh `Review`, `Files`, `Terminal`, `Browser`, `Plugins`, `Subagents`, `Artifacts`.
- **`Side Panel` (`Ctrl + Shift + B`, phóng to toàn màn hình `Ctrl + Shift + M`)**:
  - Khi phóng to toàn màn hình, thanh **khung chat nổi mini** xuất hiện ở đáy giúp bạn ra lệnh tiếp cho Agent ngay khi đang xem Browser, Review diff hoặc sửa code.
  - **`Review`**: Xem diff Git theo dòng, Stage/Unstage/Discard, **bình luận từng dòng** đính vào chat, và **`Commit / Amend / Push`**.
  - **`Files`**: Tạo tệp/thư mục mới, xóa tệp, sửa code bằng **Monaco Editor offline** (`Ctrl + S` lưu nhanh), đọc **PDF/DOCX/XLSX/PPTX** (`Quote`) và xem ảnh kèm **Vision OCR**.
  - **`Terminal`**: PowerShell / CMD đa phiên kèm thanh **Quick Scripts** (`package.json`, `main.py`, `index.html`) và các cổng **`localhost`** đang mở để bấm xem ngay trên Browser.
  - **`Browser`**: Trình duyệt tích hợp `<webview>` + Preview Server `127.0.0.1:3099`, chụp ảnh màn hình thành Artifact và **AI Inspect UI**.

### 6. Phím tắt chính
| Phím tắt | Chức năng |
| :--- | :--- |
| `Ctrl + K` / `Ctrl + P` | Tìm kiếm hợp nhất (hội thoại, tệp, dự án, lệnh) |
| `Ctrl + N` | Tạo cuộc trò chuyện mới |
| `Ctrl + L` | Trích dẫn đoạn văn bản đang bôi đen vào ô chat |
| `Ctrl + S` | Lưu nhanh tệp đang mở trong tab `Files` |
| `Ctrl + B` | Ẩn/Hiện thanh bên trái |
| `Ctrl + Alt + O` | Ẩn/Hiện bảng **Overview** |
| `Ctrl + Shift + B` | Ẩn/Hiện **Side Panel** |
| `Ctrl + Shift + M` | Phóng to / Thu nhỏ **Side Panel** (kèm khung chat nổi) |
| `Ctrl + T` / `Ctrl + J` | Mở Tab mới / Mở Terminal |

---

## 🧠 Danh Sách Mô Hình AI Cục Bộ (RTX 5060 8GB + 32GB RAM)

| Mô hình | Chuyên môn chính |
| :--- | :--- |
| `auto` | **Điều phối đa mô hình song song** (mặc định khuyến nghị) |
| `coder-game-2d3d:7b` | Game 2D/3D (16K ctx): Canvas, Three.js, Unity, Godot |
| `coder-web-app:7b` | Web & App (16K ctx): React, TypeScript, Next.js, Node.js, Tailwind |
| `qwen2.5-coder:7b` | Lập trình đa năng tốc độ cao |
| `qwen2.5-coder:14b` | Kiến trúc dự án lớn & refactor sâu |
| `qwen2.5-coder:1.5b` | Phản hồi siêu nhanh / Autocomplete VS Code |
| `deepseek-r1:8b` | Phân tích, suy luận sâu, debug lỗi khó |
| `qwen3.5:4b` | **Vision Multimodal**: đọc ảnh UI, báo lỗi, tài liệu scan, OCR |
| `gemma4:e4b` | Trợ lý đa năng tiếng Việt, tóm tắt tài liệu |
| `nomic-embed-text` | Embedding tìm kiếm codebase cho VS Code Continue |
| `DreamShaper 8` | Tạo ảnh Offline 2D/3D Asset bằng Vulkan GPU |

Ngoài 9 model Offline, vào **Settings → Models & API Keys** để kết nối thêm **Google Gemini, Anthropic Claude, OpenAI hoặc OpenAI-Compatible** (API Key mã hóa bằng **Windows DPAPI** lưu cục bộ trong SQLite trên ổ `D:`).

---

## 🛠️ Cài Đặt Trên Máy Mới (Sau Khi Clone Git)

> *Do giới hạn 100 MB của GitHub, trọng số mô hình (`Kho_Du_Lieu_Models/`) và động cơ (`Runtime/`) được loại trừ trong `.gitignore`.*

1. Clone kho mã nguồn về ổ `D:`:
   ```bash
   git clone https://github.com/Nguyen-Minh123/AI_LOCAL.git D:\AI_Models
   ```
2. Đảm bảo máy đã cài **Node.js** và **Python** (với `pypdf`, `python-docx`, `python-pptx`, `Pillow`).
3. Nhấp đúp **`CAI_DAT_TU_DONG.bat`** (cần mạng 1 lần) để tự tải Ollama Portable, stable-diffusion.cpp Vulkan, toàn bộ 9 model AI, DreamShaper 8, cài dependencies và biên dịch **`MinhPhe_Studio.exe`**.
4. Sau khi cài xong, có thể ngắt mạng và sử dụng 100% Offline.
