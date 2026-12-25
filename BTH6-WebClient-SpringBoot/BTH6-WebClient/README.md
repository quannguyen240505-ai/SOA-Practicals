# SOA Retail - BTH6 Web Client

Ứng dụng web quản lý quy trình mua hàng, kết nối các dịch vụ
Spring Boot từ BTH2 đến BTH5 trong dự án SOA-Practicals.

## 1. Công nghệ sử dụng

- Java 21
- Spring Boot 4.1.1
- Maven Wrapper
- HTML5, CSS3, JavaScript ES Modules
- REST API và JWT Authentication
- SQL Server tại các backend service

WebClient không sử dụng database riêng, không cần Python,
Node.js hoặc chế độ demo.

## 2. Kiến trúc hệ thống

| Service | Port | Chức năng |
|---|---:|---|
| BTH2-JWT | 8080 | Đăng ký, đăng nhập, cấp JWT |
| ProductManagement | 8081 | Sản phẩm, giá bán, giá vốn, tồn kho |
| OrderManagement | 8082 | Đơn hàng, mặt hàng, điều chỉnh tồn kho |
| ReportingService | 8083 | Báo cáo doanh thu, chi phí, lợi nhuận |
| BTH6-WebClient | 8084 | Giao diện web và HTTP proxy |

Browser gọi API cùng origin thông qua đường dẫn /api/**.

Spring Boot WebClient chuyển tiếp HTTP method, JSON payload,
Bearer Token và mã trạng thái đến backend tương ứng.

WebClient không sao chép logic nghiệp vụ của backend.

## 3. Phân quyền người dùng

| Chức năng | CUSTOMER | ADMIN |
|---|:---:|:---:|
| Đăng nhập | Có | Có |
| Xem sản phẩm | Có | Có |
| Xem giá vốn | Không | Có |
| Sử dụng giỏ hàng | Có | Có |
| Tạo đơn hàng | Có | Có |
| Xem đơn hàng của mình | Có | Có |
| Xem toàn bộ đơn hàng | Không | Có |
| Hủy đơn pending của mình | Có | Có |
| Quản lý sản phẩm | Không | Có |
| Quản lý mặt hàng trong đơn | Không | Có |
| Hoàn tất đơn hàng | Không | Có |
| Tạo và xem báo cáo | Không | Có |

Tài khoản đăng ký mới luôn có role CUSTOMER.

Role được đưa vào JWT và kiểm tra tại backend.
Ẩn chức năng trên giao diện không thay thế việc phân quyền API.

Chủ sở hữu đơn hàng được xác định từ JWT, không dựa vào
tên hoặc email khách hàng nhập trong biểu mẫu.

Các đơn hàng cũ chưa có owner_username chỉ ADMIN được truy cập.

## 4. Chuẩn bị database

Sao lưu database trước khi thực hiện migration.

Chạy lần lượt các file SQL trong thư mục BTH6-Roles-Migrations
tại thư mục gốc repository:

1. 01-BTH2_Roles.sql
   - Bổ sung Role cho bảng Users.
   - Thiết lập tài khoản quản trị.
   - Kiểm tra tính duy nhất của username.

2. 02-Order_Owner.sql
   - Bổ sung owner_username cho bảng orders.
   - Tạo index phục vụ truy vấn đơn theo chủ sở hữu.

3. 03-Order_Unicode.sql
   - Chuyển customer_name sang NVARCHAR.
   - Hỗ trợ lưu tên khách hàng tiếng Việt có dấu.

Kiểm tra biến AdminUserName trong migration đầu tiên
để phù hợp với tài khoản quản trị hiện có.

Không cần tạo database mới cho WebClient.

## 5. Hướng dẫn chạy bằng Spring Tools

1. Cài đặt JDK 21 hoặc JDK tương thích.
2. Chọn File > Import > Maven > Existing Maven Projects.
3. Chọn thư mục BTH6-WebClient-SpringBoot/BTH6-WebClient.
4. Import project có file pom.xml.
5. Cấu hình biến môi trường cho các backend service.
6. Đảm bảo JWT_SECRET đồng nhất giữa BTH2, BTH3, BTH4 và BTH5.
7. Khởi động lần lượt bốn backend service trên cổng 8080-8083.
8. Chạy Bth6WebClientApplication bằng Spring Boot App.
9. Truy cập http://localhost:8084.

Không chạy BTH1 đồng thời nếu ứng dụng sử dụng cổng 8080.

Có thể chạy WebClient bằng PowerShell:

```powershell
.\mvnw.cmd spring-boot:run
```

Đăng nhập bằng mật khẩu gốc. Giao diện tự mã hóa Base64
theo định dạng request của BTH2.

Base64 chỉ là mã hóa biểu diễn dữ liệu, không phải cơ chế
bảo mật mật khẩu.

## 6. Quy trình mua hàng

### CUSTOMER

1. Đăng ký tài khoản hoặc đăng nhập.
2. Xem danh sách sản phẩm và tồn kho.
3. Thêm sản phẩm vào giỏ hàng.
4. Nhập thông tin khách hàng.
5. Tạo đơn hàng ở trạng thái pending.
6. Theo dõi đơn hàng của mình.
7. Có thể hủy đơn pending của mình.

### ADMIN

1. Đăng nhập tài khoản quản trị.
2. Quản lý sản phẩm, giá bán, giá vốn và tồn kho.
3. Xem danh sách đơn hàng.
4. Kiểm tra chi tiết và quản lý mặt hàng.
5. Hoàn tất đơn hàng, giả lập thanh toán và vận chuyển.
6. Tạo báo cáo cho đơn completed.
7. Xem doanh thu, chi phí và lợi nhuận.

### Quy tắc tồn kho

- Tạo đơn pending: backend tự động trừ tồn kho.
- Thay đổi mặt hàng: backend điều chỉnh tồn kho tương ứng.
- Hoàn tất đơn: không trừ tồn kho lần thứ hai.
- Hủy hoặc xóa đơn pending: backend hoàn lại tồn kho.
- Không chỉnh sửa đơn đã hoàn tất hoặc đã hủy.

WebClient không gọi PUT sản phẩm để trừ kho lần nữa,
tránh cập nhật tồn kho trùng lặp.

Với đơn hàng cũ chưa có chủ sở hữu, ADMIN cần kiểm tra
tồn kho trước khi thực hiện thao tác sửa hoặc hủy.

## 7. API sử dụng

| Method | Endpoint backend | Chức năng |
|---|---|---|
| POST | /register | Đăng ký |
| POST | /login | Đăng nhập |
| GET | /auth | Kiểm tra JWT |
| GET | /products | Danh sách sản phẩm |
| GET | /products/{id} | Chi tiết sản phẩm |
| POST | /products | Thêm sản phẩm |
| PUT | /products/{id} | Cập nhật sản phẩm |
| DELETE | /products/{id} | Xóa sản phẩm |
| GET | /orders | Danh sách đơn hàng |
| GET | /orders/{id} | Chi tiết đơn hàng |
| POST | /orders | Tạo đơn hàng |
| PUT | /orders/{id} | Cập nhật trạng thái |
| DELETE | /orders/{id} | Xóa đơn pending |
| GET | /order_items | Danh sách mặt hàng |
| GET | /order_items/{id} | Chi tiết mặt hàng |
| POST | /order_items | Thêm mặt hàng |
| PUT | /order_items/{id} | Sửa mặt hàng |
| DELETE | /order_items/{id} | Xóa mặt hàng |
| GET | /reports/orders | Danh sách báo cáo đơn |
| GET | /reports/orders/{id} | Chi tiết báo cáo đơn |
| POST | /reports/orders | Tạo báo cáo đơn |
| GET | /reports/products | Danh sách báo cáo sản phẩm |
| GET | /reports/products/{id} | Chi tiết báo cáo sản phẩm |
| POST | /reports/products | Bổ sung báo cáo sản phẩm |

Khi gọi qua WebClient, thêm tiền tố /api vào endpoint.

## 8. Báo cáo và thống kê

ReportingService chỉ tạo báo cáo cho đơn completed.

- Doanh thu = đơn giá bán x số lượng.
- Chi phí = giá vốn x số lượng.
- Lợi nhuận = doanh thu - chi phí.

Giá vốn được lấy từ ProductManagement tại thời điểm
lập báo cáo, không phải snapshot tại thời điểm bán hàng.

Không tạo báo cáo trùng cho cùng một đơn hàng.

Dashboard ADMIN tổng hợp doanh thu, chi phí và lợi nhuận
từ các báo cáo đã được tạo.

Thời gian được xử lý theo UTC tại backend và hiển thị
theo múi giờ Asia/Ho_Chi_Minh trên giao diện.

## 9. Cấu trúc source code

```text
BTH6-WebClient/
|-- .mvn/wrapper/
|-- mvnw
|-- mvnw.cmd
|-- pom.xml
|-- README.md
|-- design-system/
|   `-- MASTER.md
`-- src/
    |-- main/
    |   |-- java/com/example/bth6webclient/
    |   |   |-- Bth6WebClientApplication.java
    |   |   |-- ApiProxyController.java
    |   |   |-- LocalClientFilter.java
    |   |   |-- ProxyTransport.java
    |   |   `-- ServiceRoutes.java
    |   `-- resources/
    |       |-- application.properties
    |       `-- static/
    |           |-- index.html
    |           `-- assets/
    |               |-- app.js
    |               |-- style.css
    |               `-- js/
    |                   |-- components/
    |                   |   |-- dialog.js
    |                   |   |-- sidebar.js
    |                   |   `-- ui.js
    |                   |-- core/
    |                   |   |-- actions.js
    |                   |   |-- api.js
    |                   |   |-- data.js
    |                   |   |-- router.js
    |                   |   `-- state.js
    |                   |-- modules/
    |                   |   |-- auth.js
    |                   |   |-- cart.js
    |                   |   |-- dashboard.js
    |                   |   |-- orders.js
    |                   |   |-- products.js
    |                   |   `-- reports.js
    |                   `-- utils/
    |                       `-- format.js
    `-- test/java/com/example/bth6webclient/
        `-- ClientIntegrationTest.java
```

JavaScript được chia thành 15 module theo trách nhiệm.
app.js đóng vai trò khởi tạo và kết nối các module.

## 10. Kiểm thử

### Postman

Sử dụng collection SOA BTH - Integration Tests FINAL
và environment SOA BTH Local.

| Bộ kiểm thử | Kết quả |
|---|---:|
| Regression BTH2-BTH5 | 68/68 PASS |
| BTH6 Roles and Purchase E2E | 43/43 PASS |
| Tổng assertion | 111/111 PASS |

Các bộ kiểm thử được chạy với backend và SQL Server thật.

### Java Integration Test

```powershell
.\mvnw.cmd test
```

ClientIntegrationTest sử dụng Spring Boot embedded server
và bốn HTTP mock service trên các cổng động.

Các test kiểm tra:

1. Static frontend và security headers.
2. Chuyển tiếp request đến bốn backend service.
3. HTTP error và giới hạn endpoint, method, origin.
4. Đăng ký và chuyển tiếp role khi đăng nhập.
5. Chuyển tiếp CRUD sản phẩm.
6. Phục vụ đầy đủ JavaScript modules.
7. Giữ nguyên HTTP 403 từ backend.

Kết quả ngày 25/12/2026:

- Tests run: 7
- Failures: 0
- Errors: 0
- Skipped: 0
- BUILD SUCCESS

Java Integration Test không truy cập SQL Server thật
và không thay thế kiểm thử phân quyền bằng Postman.

## 11. Bảo mật và phạm vi triển khai

- JWT được giữ trong bộ nhớ của trang.
- Tải lại trang yêu cầu đăng nhập lại.
- Backend chịu trách nhiệm xác thực và phân quyền.
- Proxy chỉ chuyển tiếp các endpoint và method cho phép.
- Giới hạn truy cập local và same-origin.
- Không commit JWT, mật khẩu hoặc JWT_SECRET lên GitHub.
- Không commit target, database backup hoặc workspace IDE.

Ứng dụng được xây dựng phục vụ bài thực hành SOA
trên môi trường local, chưa phải cấu hình production.

## 12. Xử lý lỗi

| Lỗi | Hướng xử lý |
|---|---|
| Port already in use | Kiểm tra ứng dụng đang chiếm cổng |
| HTTP 401 | Đăng nhập lại, kiểm tra JWT_SECRET |
| HTTP 403 | Kiểm tra quyền của tài khoản |
| HTTP 409 | Kiểm tra tồn kho, trạng thái hoặc báo cáo trùng |
| HTTP 502 | Kiểm tra backend service và cổng kết nối |
| Lỗi Maven | Kiểm tra JDK và Maven dependencies |
| Lỗi tiếng Việt | Kiểm tra migration Unicode |

Nếu request tạo đơn hoặc báo cáo bị timeout, kiểm tra
dữ liệu backend trước khi gửi lại để tránh thao tác trùng.