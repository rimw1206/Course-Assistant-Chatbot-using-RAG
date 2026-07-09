# Course Assistant Chatbot (RAG-Powered)

[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)

## Giới thiệu
**Course Assistant Chatbot** là một ứng dụng trợ lý học tập thông minh sử dụng công nghệ **RAG (Retrieval-Augmented Generation)**. Hệ thống cho phép sinh viên hỏi đáp dựa trên tài liệu chính thống của môn học (Slide, PDF, Giáo trình), giúp đảm bảo thông tin chính xác và hạn chế tối đa hiện tượng "ảo giác" của AI.


## Kiến trúc Hệ thống

### Tech Stack
- **Frontend:** ReactJS (Vite), Bootstrap 5.
- **Backend (API):** Node.js (Express).
- **AI Service:** Python (FastAPI), LangChain, Docling.
- **Database:** MongoDB & ChromaDB.

### Quy trình RAG
1. **Ingestion:** Tài liệu → Chunking → Embedding → ChromaDB.
2. **Retrieval:** Câu hỏi người dùng → Hybrid Search → Context liên quan.
3. **Generation:** Context (History + Summarize) + Prompt → Google Gemini LLM → Câu trả lời cuối cùng.

---

## Hướng dẫn Cài đặt & Chạy dự án

### 1. Chuẩn bị
- Đã cài đặt **Docker** và **Docker Compose**.
- API Key từ [Google AI Studio](https://aistudio.google.com/).

### 2. Cấu hình Môi trường
Sao chép file mẫu và điền các thông tin cần thiết:

**Thông tin bắt buộc điền:** 
- **API Key Tier 1**: Đối với upload file nặng trên 1mb
- **API Key Tier Free**: Đối với upload file nhẹ dưới 1mb
```bash
cp .env.example .env
```

### 3. Khởi chạy hệ thống
Sử dụng một lệnh duy nhất để khởi động toàn bộ các service:
```bash
docker-compose up -d --build
```


## Truy cập Hệ thống

Sau khi khởi chạy thành công, truy cập trực tiếp theo từng service:

| Thành phần | URL Truy cập |
| :--- | :--- |
| **Ứng dụng chính (Frontend)** | [http://localhost:3000](http://localhost:3000) |
| **Backend API Health** | [http://localhost:5000/api/health](http://localhost:5000/api/health) |
| **Mongo Express (Quản lý DB)** | [http://localhost:8081](http://localhost:8081) |

## Chức năng chính
- **Xác thực:** Đăng nhập Email/Password & Google OAuth.
- **RAG Pipeline:** Tải lên Slide, PDF và thực hiện nhúng (embedding) tự động.
- **AI Chat:** Hỏi đáp có dẫn chứng (citations), hỗ trợ Hybrid Search.
- **Memory:** Hệ thống nhớ ngữ cảnh thông minh (Hybrid Memory).
- **Admin Dashboard:** Quản lý lớp học, sinh viên, giảng viên và tài liệu.

## Hướng dẫn Kiểm thử hệ thống (Dành cho Giám khảo)

Hệ thống tích hợp sẵn cơ chế **Auto-Seed-Data** và **Demo Login** để giám khảo có thể kiểm thử toàn bộ tính năng ngay lập tức mà không cần cấu hình gì thêm.

### Đăng nhập không cần Google

Ở giao diện trang Login, cuộn xuống tìm ô **"Chấm điểm nhanh"** và bấm trực tiếp vào role muốn kiểm thử:

| Nút bấm | Vào giao diện |
| :--- | :--- |
| **Quản trị viên** | Admin Dashboard |
| **Giảng viên** | Teacher Chat |
| **Sinh viên** | Student Chat |

> **Gợi ý:** Dùng 3 cửa sổ khác nhau để test cả 3 role đồng thời.

## Tài liệu Báo cáo

Toàn bộ tài liệu báo cáo và đánh giá dự án được lưu trữ trong thư mục [`report/`](./report/):
- **`report.pdf`**: Bản báo cáo chi tiết của dự án.
- **`rubric.xlsx`**: Bảng tiêu chí chấm điểm và phân công công việc.
- **`video demo.txt`**: Chứa liên kết video demo hệ thống.

## Thành viên thực hiện
| MSSV | Họ và Tên |
| :--- | :--- |
| **52300011** | Dương Chí Chung |
| **52300009** | Tôn Lê Gia Bảo |
| **52300051** | Phan Đình Phú |

**Giảng viên hướng dẫn:** Vũ Đình Hồng


