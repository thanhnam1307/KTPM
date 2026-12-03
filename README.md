# BookVerse — Website Bán Sách Kiến Trúc Microservices & Design Patterns

Hệ thống thương mại điện tử bán sách áp dụng **Microservices Architecture** (1 API Gateway + 5 Services độc lập theo mô hình **Database-per-Service**) và **14 Design Patterns** bằng **Python (FastAPI)** + **React (Vite + Framer Motion)**.

> Xem chi tiết sơ đồ kiến trúc (Mermaid), luồng Saga Orchestration & Rollback và bảng ánh xạ mã nguồn từng Design Pattern tại [ARCHITECTURE.md](./ARCHITECTURE.md).

## 1. Cấu trúc dự án

```text
KTPM/
├── shared/                   # Singleton TokenManager (JWT) & SQLiteConnectionManager
├── services/
│   ├── api_gateway/          # Port 8000 — Facade, Circuit Breaker, Chain of Responsibility
│   ├── auth_service/         # Port 8001 — Singleton, Repository (data/auth.db)
│   ├── book_service/         # Port 8002 — Repository, Builder, Decorator (data/books.db)
│   ├── order_service/        # Port 8003 — Saga, State, Builder, Strategy (data/orders.db)
│   ├── payment_service/      # Port 8004 — Factory Method, Strategy, Adapter (data/payments.db)
│   └── notification_service/ # Port 8005 — Observer, Template Method (data/notifications.db)
├── frontend/                 # Port 5173 (dev) / 3000 (Docker) — React + Vite + Framer Motion
├── scripts/
│   ├── start_local.ps1       # Khởi chạy toàn bộ 6 services + Frontend trên Windows
│   └── stop_local.ps1        # Dừng toàn bộ tiến trình local
├── tests/
│   └── test_microservices.py # Bộ kiểm thử tự động Design Patterns & End-to-End Saga
├── docker-compose.yml        # Triển khai đầy đủ bằng Docker (6 services + Nginx Frontend)
└── ARCHITECTURE.md           # Tài liệu thiết kế kiến trúc & sơ đồ Mermaid
```

## 2. Hướng dẫn tải về và chạy

```bash
git clone https://github.com/thanhnam1307/KTPM.git
cd KTPM
```

### Cách 1: Chạy bằng Docker Compose (Khuyên dùng — không cần cài Python/Node.js)
Yêu cầu: Đã cài **Docker Desktop**.
```bash
docker compose up --build
```
- **Website bán sách**: `http://localhost:3000`
- **API Gateway Swagger Docs**: `http://localhost:8000/docs`
- Dừng hệ thống: `Ctrl + C` hoặc `docker compose down`

### Cách 2: Chạy trực tiếp trên Windows (không cần Docker)
Yêu cầu: Đã cài **Python 3.10+** và **Node.js 18+**.
```powershell
# 1. Cài đặt thư viện (chỉ cần chạy lần đầu sau khi clone)
pip install -r requirements.txt
cd frontend
npm install
cd ..

# 2. Khởi chạy toàn bộ 6 Microservices + Frontend
powershell -ExecutionPolicy Bypass -File .\scripts\start_local.ps1
```
- **Website bán sách**: `http://localhost:5173`
- **API Gateway Swagger Docs**: `http://127.0.0.1:8000/docs`
- Dừng toàn bộ:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\stop_local.ps1
```

## 3. Tài khoản dùng thử & Tính năng chính

Dữ liệu sách mẫu và tài khoản được hệ thống **tự động khởi tạo** vào các database SQLite riêng ở lần chạy đầu tiên:

| Vai trò | Email | Mật khẩu |
| :--- | :--- | :--- |
| **Khách hàng** | `khachhang@bookverse.vn` | `123456` |
| **Quản trị viên (Admin)** | `admin@bookverse.vn` | `admin123` |

### Các trang & tính năng nổi bật:
- **Cửa hàng (`/`)**: Bento Hero Carousel, Kệ sách bán chạy, Tìm kiếm gợi ý trực tiếp, Thanh bộ lọc cột trái (Thể loại, Khoảng giá, Đánh giá, Tồn kho, Yêu thích).
- **Chi tiết sách (`/books/:id`)**: Bìa sách 3D, Đọc thử trích đoạn, Chọn dịch vụ kèm thêm (Gói quà, Ebook, Ấn bản chữ ký), Thông tin chi tiết & Đánh giá độc giả.
- **Giỏ hàng (`/cart`)**: Tự lưu giỏ hàng, thanh tiến độ Freeship (từ 300k), chọn mã giảm giá (`BOOK10`, `SAVE50K`, `VIP20`).
- **Thanh toán (`/checkout`) & Xác nhận đơn (`/order-success`)**: Chọn phương thức thanh toán (VNPay QR, MoMo, Thẻ tín dụng, Chuyển khoản ngân hàng, COD) và hóa đơn xác nhận đầy đủ.
- **Đơn hàng (`/orders`) & Tài khoản (`/profile`)**: Theo dõi tiến trình giao hàng 4 bước, chỉnh sửa thông tin cá nhân, địa chỉ mặc định và đổi mật khẩu.

## 4. Chạy bộ kiểm thử tự động

```powershell
python tests/test_microservices.py
```
