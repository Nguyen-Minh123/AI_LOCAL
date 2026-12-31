# MinhPhe studio — Trạm AI Cá Nhân & Bản Sao Google Antigravity App (100% Portable trên ổ D:)

Ứng dụng desktop AI Agentic lấy cảm hứng từ **Google Antigravity App**, chạy **miễn phí & hoàn toàn Offline** (không cần Wi-Fi, không đụng tới ổ `C:` hệ thống). Tích hợp **9 mô hình AI cục bộ tối ưu cho RTX 5060**, tạo ảnh **DreamShaper 8 (Vulkan)**, đọc phân tích tài liệu lớn (PDF, Word, Excel, PowerPoint, ZIP, code, ảnh Vision OCR) và hỗ trợ thêm API ngoài (Gemini, Claude, OpenAI).

> **Ảnh mẫu tạo hoàn toàn Offline trên RTX 5060 bằng DreamShaper 8:**
>
> ![Demo RPG Crystal Sword Icon](Projects/Generated_Images/Demo_RPG_Crystal_Sword_Icon.png)

---

## 📂 Cấu Trúc Thư Mục (Đã Tối Giản Gọn Sạch)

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

## ▶️ Cách Mở & Sử Dụng Nhanh

### 1. Mở ứng dụng
- Nhấp đúp **`MinhPhe_Studio.exe`** (có thể chuột phải → **Pin to taskbar** để ghim lên thanh tác vụ).
- Khi đóng cửa sổ ứng dụng, hệ thống **tự động giải phóng tiến trình AI/VRAM**. Nếu cần tắt cưỡng bức mọi tiến trình AI ngầm, chạy **`TAT_TAT_CA_AI.bat`**.

### 2. Quản lý Dự án (`Projects`) & Nhiều cuộc hội thoại
- Nhấn biểu tượng `⚙/⫶` cạnh mục **`Projects`** (thanh bên trái) để mở thư mục thật trên máy bằng Windows Explorer.
- Mỗi dự án hiển thị **dạng cây mở rộng** chứa **nhiều cuộc hội thoại riêng biệt**:
  - Di chuột vào **tên dự án** → nhấn **`+`** để tạo hội thoại mới trong dự án đó, hoặc **`⋯`** để đặt quyền riêng (`Inherit Global`, `Request Review`, `Auto`, **`Turbo`**), mở **Files**, mở Windows Explorer hoặc gỡ dự án khỏi danh sách.
  - Di chuột vào **từng cuộc hội thoại** → nhấn trực tiếp nút **Ghim (`Pin`)** (luôn xếp lên đầu), **Xóa (`Trash`)** hoặc **`⋯`** (**Đổi tên**, **Fork**, **Chia đôi phải**).
- Nhấn biểu tượng Mặt trời / Mặt trăng ở góc dưới trái để đổi giữa **Dark (`#09090B`)** và **Light (`#FFFFFF`)**; nhấn **`VI` / `EN`** để đổi ngôn ngữ.

### 3. Chế độ quyền `Turbo` (Chạy không giới hạn)
Ở góc dưới bên phải ô chat (hoặc trong menu **`⋯`** của từng dự án / **Settings → Permissions**), chọn preset phù hợp:
- **`Request Review`**: Hỏi duyệt trước khi chạy lệnh Terminal hoặc xóa tệp.
- **`Auto`**: Tự chạy thao tác an toàn, chỉ hỏi với lệnh nguy hiểm.
- **`Turbo`**: *Run all commands without restrictions.* — Thực thi mọi lệnh và thao tác tệp ngay lập tức không hỏi duyệt, timeout Terminal `120s`, cho phép đọc/ghi ngoài thư mục dự án (vẫn bảo vệ an toàn cho `C:\Windows`, `C:\Program Files*` và các thư mục lõi `Runtime`, `Kho_Du_Lieu_Models`, `System`).
- **`Plan Only`**: Chỉ lập **Implementation Plan** mà không chỉnh sửa tệp trực tiếp.

### 4. Model **`Auto (Multi-Model)`** — Tự động chọn & kết hợp nhiều model song song
Mặc định ở đầu danh sách chọn model là **`✨ Auto (Multi-Model)`**:
- **Phân tích thư mục / tài liệu đa phương thức**: Tự tách **Map-Reduce theo từng tệp** chạy song song (`OLLAMA_NUM_PARALLEL=2`, `OLLAMA_MAX_LOADED_MODELS=2`, `num_ctx=16384` kèm tự động mở rộng `32K` / nén ngữ cảnh chống lỗi tràn context `HTTP 400`):
  - **Qwen 3.5 Vision (`qwen3.5:4b`)** đọc & OCR toàn bộ hình ảnh.
  - **Gemma 4 E4B (`gemma4:e4b`)** & **Coder 7B** phân tích từng tệp PDF, Word, Excel (tự tóm tắt thông minh các file `.xlsx` nhiều MB theo header + đầu/giữa/cuối), PowerPoint, Markdown, CSV.
  - **Bộ tổng hợp (Synthesizer)** gom tất cả kết quả lại thành 1 báo cáo thống nhất.
- **Xây dựng dự án phức tạp**: Chạy song song **DeepSeek-R1 8B** (kiến trúc/kế hoạch) + **Web/App 16K hoặc Game 2D/3D 16K** (spec giao diện/gameplay), rồi bàn giao cho Lead Builder gọi tool tạo file thật.
- **Tác vụ đơn lẻ**: Tự định tuyến thẳng sang đúng model chuyên biệt để phản hồi nhanh nhất.

### 5. Đọc tài liệu lớn & Side Panel đa tab
- **`Overview` (`Ctrl+Alt+O`)**: Truy cập nhanh `Review`, `Files`, `Terminal`, `Browser`, `Plugins`, `Subagents`, `Artifacts`.
- **`Side Panel` (`Ctrl+Shift+B`, phóng to `Ctrl+Shift+M`, tab mới `Ctrl+T`)**:
  - **`Review`**: Xem diff Git xanh/đỏ theo dòng, Stage/Unstage/Discard, **bình luận trực tiếp từng dòng** đính kèm vào chat, và **`Commit / Amend / Push`**.
  - **`Files`**: Mở/sửa code bằng **Monaco Editor offline**, xem **PDF/DOCX/XLSX/PPTX** (`Quote` gửi vào chat) và ảnh kèm nút **Vision OCR**.
  - **`Terminal`**: PowerShell / CMD đa phiên thực tế (`@xterm/xterm`).
  - **`Browser`**: Trình duyệt tích hợp `<webview>` + Preview Server `127.0.0.1:3099`, chụp ảnh màn hình thành Artifact và **AI Inspect**.
- **Automations**: Lập lịch chạy prompt định kỳ ngay trên máy.
- **Plugins & Skills**: Bật/tắt `Skills`, chỉnh `Rules`, tạo ảnh **DreamShaper 8 Offline (Vulkan)** và xem đường dẫn `cau_hinh_vscode_continue.json` cho VS Code Continue.

### 6. Phím tắt chính
| Phím tắt | Chức năng |
| :--- | :--- |
| `Ctrl + K` / `Ctrl + P` | Tìm kiếm hợp nhất (hội thoại, tệp, dự án, lệnh) |
| `Ctrl + B` | Ẩn/Hiện thanh bên trái |
| `Ctrl + Alt + O` | Ẩn/Hiện bảng **Overview** |
| `Ctrl + Shift + B` | Ẩn/Hiện **Side Panel** |
| `Ctrl + Shift + M` | Phóng to / Thu nhỏ **Side Panel** |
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
| `qwen3.5:4b` | **Vision Multimodal**: đọc ảnh UI, báo lỗi, CCCD/hóa đơn, OCR |
| `gemma4:e4b` | Trợ lý đa năng tiếng Việt, tóm tắt tài liệu |
| `nomic-embed-text` | Embedding tìm kiếm codebase cho VS Code Continue |
| `DreamShaper 8` | Tạo ảnh Offline 2D/3D Asset bằng Vulkan GPU |

Ngoài 9 model Offline, bạn có thể vào **Settings → Models & API Keys** để thêm **Google Gemini, Anthropic Claude, OpenAI hoặc OpenAI-Compatible** (API Key được mã hóa an toàn bằng **Windows DPAPI** lưu cục bộ trong SQLite).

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
