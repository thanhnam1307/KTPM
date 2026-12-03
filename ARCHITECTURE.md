# Tài liệu Kiến trúc Hệ thống — BookVerse (Microservices Bookstore)

## 1. Tổng quan Kiến trúc Microservices

**BookVerse** là hệ thống thương mại điện tử bán sách được thiết kế theo mô hình **Microservices Architecture** kết hợp nguyên tắc **Database-per-Service** (mỗi dịch vụ sở hữu hoàn toàn một cơ sở dữ liệu SQLite riêng biệt, không chia sẻ trực tiếp bảng dữ liệu với nhau).

```mermaid
flowchart TB
    Client["Web Frontend (React + Vite :5173 / Nginx :3000)"]
    GW["API Gateway (:8000)<br/>Facade • Circuit Breaker • Chain of Responsibility"]

    Auth["Auth & User Service (:8001)<br/>Singleton • Repository"]
    Book["Book Catalog Service (:8002)<br/>Repository • Builder • Decorator"]
    Order["Order Service (:8003)<br/>Saga • State • Builder • Strategy"]
    Payment["Payment Service (:8004)<br/>Factory Method • Strategy • Adapter"]
    Notif["Notification Service (:8005)<br/>Observer • Template Method"]

    DB1[("auth.db")]
    DB2[("books.db")]
    DB3[("orders.db")]
    DB4[("payments.db")]
    DB5[("notifications.db")]

    Client -->|HTTP REST /api/*| GW
    GW --> Auth
    GW --> Book
    GW --> Order
    GW --> Payment
    GW --> Notif

    Order -->|1. Quote & 3. Reserve/Release Stock| Book
    Order -->|4. Process Payment / Refund| Payment
    Order -->|5. Emit Domain Events| Notif
    Auth -->|USER_REGISTERED Event| Notif

    Auth --- DB1
    Book --- DB2
    Order --- DB3
    Payment --- DB4
    Notif --- DB5
```

### Danh sách 6 Microservices độc lập

| Dịch vụ | Port | Database riêng | Trách nhiệm chính |
| :--- | :---: | :--- | :--- |
| **API Gateway** | `8000` | Không | Điểm vào duy nhất (`/api/*`), gộp API (`/api/bootstrap`, `/api/system/architecture`), Rate Limit, JWT Auth, Circuit Breaker |
| **Auth & User Service** | `8001` | `data/auth.db` | Đăng ký, đăng nhập, cấp & xác thực JWT (HS256), quản lý hồ sơ và vai trò (`customer`, `admin`) |
| **Book Catalog Service** | `8002` | `data/books.db` | Danh mục sách, tìm kiếm/lọc động, tính giá tùy chọn cộng thêm (Decorator), giữ & hoàn trả tồn kho |
| **Order Service** | `8003` | `data/orders.db` | Giỏ hàng/Checkout điều phối Saga, áp mã giảm giá, quản lý vòng đời trạng thái đơn hàng |
| **Payment Service** | `8004` | `data/payments.db` | Xử lý thanh toán đa kênh (VNPay QR, MoMo, Thẻ tín dụng, COD, Chuyển khoản ngân hàng Legacy), hoàn tiền |
| **Notification Service** | `8005` | `data/notifications.db` | Nhận sự kiện nghiệp vụ và phát thông báo đa kênh (`IN_APP`, `EMAIL`, `SMS`, `AUDIT_LOG`) |

---

## 2. Bản đồ 14 Design Patterns & Microservices Patterns đã áp dụng

### A. Nhóm Creational Patterns (Khởi tạo)
1. **Singleton Pattern**
   - *Vị trí*: `shared/security.py` (`TokenManager`), `shared/database.py` (`SQLiteConnectionManager`)
   - *Mục đích*: Đảm bảo duy nhất một bộ quản lý cấu hình ký/xác thực JWT và một connection manager thread-safe cho mỗi tệp SQLite trong từng service.
2. **Factory Method Pattern**
   - *Vị trí*: `services/payment_service/factory.py` (`PaymentStrategyFactory`)
   - *Mục đích*: Khởi tạo động đối tượng chiến lược thanh toán (`vnpay`, `momo`, `credit_card`, `cod`, `bank_transfer`) mà không rải rác câu lệnh `if/elif` ở tầng API controller.
3. **Builder Pattern**
   - *Vị trí*: `services/book_service/repository.py` (`BookQueryBuilder`), `services/order_service/builder.py` (`OrderBuilder`)
   - *Mục đích*:
     - `BookQueryBuilder`: Xây dựng truy vấn SQL động theo từ khóa, thể loại, khoảng giá, tồn kho, sắp xếp an toàn (parameterized query).
     - `OrderBuilder`: Lắp ráp đối tượng đơn hàng phức tạp gồm khách hàng, danh sách sách đã gắn Decorator, áp dụng DiscountStrategy, tính phí ship miễn phí từ 300.000đ.

### B. Nhóm Structural Patterns (Cấu trúc)
4. **Facade Pattern**
   - *Vị trí*: `services/api_gateway/main.py`
   - *Mục đích*: Cung cấp giao diện thống nhất `/api/*` che giấu hoàn toàn địa chỉ & cấu trúc của 5 dịch vụ phía sau; đồng thời cung cấp endpoint API Composition (`/api/bootstrap`, `/api/system/architecture`).
5. **Decorator Pattern**
   - *Vị trí*: `services/book_service/decorators.py` (`BaseBookItem`, `GiftWrapDecorator`, `EbookBundleDecorator`, `SignedEditionDecorator`)
   - *Mục đích*: Cho phép khách hàng chọn linh hoạt nhiều dịch vụ cộng thêm (Bọc quà +15k, Ebook PDF/EPUB +25k, Ấn bản chữ ký +50k) tại runtime và tự động bóc tách bảng kê chi tiết giá mà không cần tạo hàng loạt lớp con tổ hợp.
6. **Adapter Pattern**
   - *Vị trí*: `services/payment_service/adapter.py` (`LegacyBankGatewayAdapter` bọc `LegacyBankWireSDK`)
   - *Mục đích*: Chuyển đổi giao diện không tương thích của hệ thống ngân hàng cũ (`make_wire_transfer(iban_reference, amount_in_vnd_int)`) về đúng chuẩn giao diện `PaymentStrategy.pay(...)` của Payment Service.

### C. Nhóm Behavioral Patterns (Hành vi)
7. **Strategy Pattern**
   - *Vị trí*:
     - `services/payment_service/strategies.py` (`VNPayQRStrategy`, `MoMoWalletStrategy`, `CreditCardStrategy`, `CODStrategy`)
     - `services/order_service/discounts.py` (`NoDiscountStrategy`, `PercentageDiscountStrategy`, `FixedAmountDiscountStrategy`)
   - *Mục đích*: Đóng gói các thuật toán thanh toán và thuật toán tính khuyến mãi (`BOOK10`, `SAVE50K`, `VIP20`) để dễ dàng thay thế và mở rộng theo nguyên lý Open/Closed (OCP).
8. **State Pattern**
   - *Vị trí*: `services/order_service/states.py` (`PendingState`, `PaidState`, `ShippingState`, `DeliveredState`, `CancelledState`)
   - *Mục đích*: Kiểm soát chặt chẽ luồng chuyển trạng thái hợp lệ của đơn hàng, tự động chặn các chuyển đổi sai (ví dụ: không thể hủy đơn đã `DELIVERED`).
9. **Observer Pattern**
   - *Vị trí*: `services/notification_service/observer.py` (`NotificationEventBus`, `ChannelNotificationObserver`)
   - *Mục đích*: Khi sự kiện nghiệp vụ (`ORDER_PAID`, `ORDER_CANCELLED`, `ORDER_STATUS_CHANGED`, `USER_REGISTERED`) đến, Subject tự động thông báo đồng thời tới các Observer đã đăng ký (In-App, Email, SMS, Audit Log).
10. **Template Method Pattern**
    - *Vị trí*: `services/notification_service/channels.py` (`BaseNotificationChannel.send()`)
    - *Mục đích*: Chuẩn hóa khung quy trình gửi thông báo (`resolve_recipient` → `format_title` → `format_body` → `deliver`), cho phép từng kênh chỉ cần ghi đè phần định dạng đặc thù.
11. **Chain of Responsibility Pattern**
    - *Vị trí*: `services/api_gateway/middleware.py` (`RateLimitHandler` → `AuthContextHandler`)
    - *Mục đích*: Chuỗi xử lý tiền kiểm soát request tại API Gateway trước khi chuyển tiếp xuống microservice.

### D. Nhóm Microservices Architecture Patterns
12. **Saga Pattern (Orchestration + Compensating Transaction)**
    - *Vị trí*: `services/order_service/saga.py` (`OrderCheckoutSaga`)
    - *Mục đích*: Đảm bảo tính nhất quán dữ liệu phân tán khi đặt hàng xuyên qua 4 microservices (Book, Order, Payment, Notification). Nếu bước thanh toán thất bại, Saga tự động chạy giao dịch bù (**Compensating Transaction**) gọi `POST /books/release` để hoàn trả tồn kho và chuyển đơn sang `CANCELLED`.
13. **Circuit Breaker Pattern**
    - *Vị trí*: `services/api_gateway/circuit_breaker.py` (`CircuitBreaker`)
    - *Mục đích*: Bảo vệ API Gateway khỏi hiệu ứng dây chuyền (cascading failure) với 3 trạng thái `CLOSED` → `OPEN` → `HALF_OPEN`.
14. **Database-per-Service & Repository Pattern**
    - *Vị trí*: `repository.py` ở cả 5 services
    - *Mục đích*: Tách biệt hoàn toàn nghiệp vụ khỏi tầng lưu trữ SQLite, giúp mỗi service có thể thay đổi DB độc lập (ví dụ nâng cấp riêng Order Service sang PostgreSQL mà không ảnh hưởng service khác).

---

## 3. Luồng Giao dịch Phân tán (Saga Orchestration & Rollback)

```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng (React UI)
    participant GW as API Gateway (:8000)
    participant Order as Order Service (:8003)
    participant Book as Book Service (:8002)
    participant Pay as Payment Service (:8004)
    participant Notif as Notification Service (:8005)

    User->>GW: POST /api/orders/checkout
    GW->>Order: Forward (sau RateLimit + JWT Auth)
    Order->>Book: POST /books/quote (Decorator Pattern)
    Book-->>Order: Đơn giá chi tiết + Add-ons
    Order->>Order: OrderBuilder + DiscountStrategy -> Lưu PENDING
    Order->>Book: POST /books/reserve (Trừ tồn kho)
    Book-->>Order: 200 OK (Đã giữ hàng)
    Order->>Pay: POST /payments/process (Factory + Strategy/Adapter)

    alt Thanh toán thành công
        Pay-->>Order: 200 OK (transaction_ref)
        Order->>Order: State Pattern: PENDING -> PAID
        Order->>Notif: POST /events (ORDER_PAID)
        Notif->>Notif: Observer + Template Method (InApp, Email, SMS, Audit)
        Order-->>GW: 200 OK + Saga Trace
        GW-->>User: Đặt hàng thành công!
    else Thanh toán thất bại (Saga Compensation)
        Pay-->>Order: 402 Payment Failed
        Order->>Book: POST /books/release (Hoàn trả tồn kho!)
        Book-->>Order: 200 OK (Stock restored)
        Order->>Order: State Pattern: PENDING -> CANCELLED
        Order->>Notif: POST /events (ORDER_CANCELLED)
        Order-->>GW: 402 + Saga Compensation Trace
        GW-->>User: Báo lỗi & xác nhận đã hoàn tồn kho
    end
```

## 4. Biểu đồ Trạng thái Đơn hàng (State Pattern)

```mermaid
stateDiagram-v2
    [*] --> PENDING : OrderBuilder tạo đơn
    PENDING --> PAID : Thanh toán thành công
    PENDING --> CANCELLED : Hết hàng / Lỗi thanh toán (Saga Rollback)
    PAID --> SHIPPING : Admin giao đơn vị vận chuyển
    PAID --> CANCELLED : Admin hủy (Hoàn kho + Hoàn tiền)
    SHIPPING --> DELIVERED : Giao hàng thành công
    DELIVERED --> [*]
    CANCELLED --> [*]
```
