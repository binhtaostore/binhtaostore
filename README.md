# Binh Tao Store Website

A deployment-ready static website for Binh Tao Store with a black-and-white Apple-inspired design, responsive layout, service sections, price list, reviews, contact form, and SEO metadata.

Business details:

- Phone/Zalo: 0865 158 979
- Address: Xã Hiệp Hòa, tỉnh Bắc Ninh, Việt Nam
- Facebook: https://www.facebook.com/share/14gcstJP42b/?mibextid=wwXIfr

## Local Preview

Open `index.html` directly in a browser, or serve the folder with any static server:

```bash
python -m http.server 4173
```

## Deploy

The site deploys automatically to GitHub Pages through GitHub Actions whenever changes are pushed to `main`.

Production URL:

```text
https://binhtaostore.github.io/binhtaostore/
```

It can also be deployed to Netlify, Vercel, Cloudflare Pages, or any static host. Use the repository root as the publish directory.

## Customize

Update the phone number, email address, final service prices, and canonical URL in `index.html` before publishing to a production domain.

## Điều hành nội bộ

Mở [đăng nhập](https://binhtaostore.github.io/binhtaostore/admin-login.html) để vào bảng điều hành. Tài khoản cá nhân cần ứng dụng TOTP. Sau khi nhận lời mời, đặt mật khẩu rồi đăng nhập và quét mã QR lần đầu. Dùng một tab cho cả phiên. Khi quên mật khẩu, yêu cầu liên kết rồi mở liên kết trong cùng tab và trình duyệt. Không chia sẻ liên kết. Nếu mất thiết bị TOTP, chủ dự án phải xác minh người dùng trước khi xử lý trong Supabase Auth.

### Thiết lập trên một dự án trống

1. Chạy internal/schema.sql một lần. Tắt đăng ký công khai, bật TOTP. Cấu hình Site URL tới admin-login.html, thêm URL đó với hậu tố ?reset=1 vào danh sách chuyển hướng. Kiểm tra dịch vụ SMTP cho email bên ngoài nhóm dự án.
2. Trong internal/config.js chỉ dùng URL dự án và khóa publishable. Tuyệt đối không đưa khóa bí mật, mật khẩu, token phiên hoặc dữ liệu vận hành vào GitHub hay Pages.
3. Mời chủ cửa hàng qua Supabase Auth. Đối chiếu UUID đúng người rồi chạy SQL trong Dashboard riêng, thay UUID bằng giá trị thực. Không tự cấp quyền cho người đăng ký đầu tiên.

~~~sql
insert into public.bt_members(id,label,role) values ('UUID','Giám đốc','owner');
~~~

4. Mời từng nhân sự trong Auth, dùng UUID trong mục Nhân sự để cấp quyền hoặc khóa. Giám đốc quản lý quyền. Quản lý và Giám đốc xem báo cáo, nhật ký, văn phòng, giao việc, cập nhật bảng giá và nhập bán. Bán hàng xem giá, tồn và ghi bán. Kỹ thuật xem tồn và việc được giao. Agent dùng danh tính riêng chỉ đọc và cập nhật trạng thái, kết quả việc được giao. Agent không yêu cầu TOTP, không dùng vai trò này cho nhân viên. Không chia sẻ tài khoản chủ. Quyền thực thi nằm tại PostgreSQL.
5. Cập nhật văn phòng từ JSON riêng trong bảng điều hành. Không ghi van-phong/data.json lên repo. Danh sách phòng là bản chụp tại thời điểm cập nhật. Không tự đồng bộ dịch vụ bên ngoài. Giá mẫu tính theo nghìn đồng, chỉ công bố sau khi rà soát. Bảng giá lưu trên trình duyệt đời cũ không được tự tải lên. Tổng tiền bán nhập theo đồng cho cả dòng hàng. Báo cáo lấy từ giao dịch ghi sổ, theo múi giờ Việt Nam. Nhật ký chỉ ghi các thay đổi dữ liệu. Danh sách kho, thành viên và việc chịu giới hạn dòng của Data API.

### Kiểm thử cục bộ

~~~sh
npm install --no-save --ignore-scripts @electric-sql/pglite@0.3.14 jsdom@26
node tests/permissions.mjs
node tests/ui.mjs
~~~

Bộ thử dùng PostgreSQL tạm, mô phỏng các hàm nhận dạng và giao diện DOM. Kiểm tra lại luồng mời, TOTP, thu hồi, đặt lại mật khẩu trên dự án đích trước khi đưa dữ liệu kinh doanh vào.

### Trạng thái Claude trên PC

Dùng internal/bridge.sql sau schema.sql trên dự án mới. Trong dữ liệu riêng office, đánh dấu đúng 12 tác vụ bằng source có giá trị claude-pc. Đối chiếu ID với lịch trước khi ghép, giữ trường source nếu nhập lại JSON. Không công bố ID hoặc tệp nội bộ. Lịch tổng hợp truyền riêng mã trạng thái, mã lịch và giờ kế tiếp qua dong-bo.html. Đây là luồng một chiều, không điều khiển tác vụ và không cấp quyền quản trị cho Claude.

Giám đốc ghép một hồ sơ Chrome trong Nhân sự và Agent. Quyền ghi trạng thái lưu tại localStorage của tên miền, độc lập với phiên đăng nhập, hết hạn sau 90 ngày. Không dùng trên máy công cộng. Nút Ngắt đồng bộ thu hồi quyền trên máy chủ, ghép lại sẽ thay máy cũ. Giữ trang web và các script cùng tên miền đáng tin cậy. Kiểm tra quyền bằng trang đồng bộ. Chỉ xác nhận một lượt gửi khi thấy 12/12 và giờ tương ứng ở văn phòng. Những lịch ngoài danh sách giữ mốc dữ liệu cũ. Máy phải bật, Chrome cùng hồ sơ đã ghép và Claude Desktop phải cho phép dùng máy tính. Không có đường ghi dự phòng ra GitHub.

### Phòng Công nghệ và Antigravity

Chạy internal/antigravity.sql một lần sau schema.sql. Phòng Công nghệ hiển thị thêm trên trang 3D, tách khỏi bản chụp office và tổng lịch Claude. Chỉ Giám đốc có xác thực hai lớp mới có thể ghép hoặc ngắt thiết bị. Quản lý chỉ xem kết quả.

1. Mở antigravity.html trong hồ sơ trình duyệt mà Antigravity sử dụng. Mã nhận diện công khai là SHA-256 của khóa ngẫu nhiên lưu riêng trên trình duyệt. Chỉ chuyển mã nhận diện cho Giám đốc. Không đưa khóa, dữ liệu trình duyệt hoặc phiên quản trị vào cuộc trò chuyện.
2. Trong Văn phòng 3D, chọn Công nghệ, mở Quản lý kết nối và ghép mã đã đối chiếu. Hệ thống chỉ có một chỗ ghép trong 90 ngày. Ngắt trước khi đổi thiết bị. Việc ngắt xóa kết quả gần nhất và thu hồi quyền ghi trên máy chủ.
3. Từ Antigravity, mở lại antigravity.html và chọn Kiểm tra và gửi một lần. Trang chỉ tải HTML trang chủ và đối chiếu tiêu đề. Máy chủ nhận ok hoặc warn, ghi giờ máy chủ và giới hạn một bản ghi mỗi 30 giây. Đối chiếu giờ và kết quả ở hai đầu. Thiết bị đã ghép có thể tự báo trạng thái, đây không phải chứng thực nguồn phần mềm hay kiểm tra mọi chức năng website.
4. Cập nhật trạng thái khi mở phòng. Kết quả cũ hơn 26 giờ có cảnh báo. Không tự tạo lịch, cấp quyền quản trị hay đọc dữ liệu Claude. Nếu xóa dữ liệu trình duyệt, đổi hồ sơ, mất máy hoặc hết hạn, ngắt rồi ghép lại.

Kiểm thử độc lập với dữ liệu mẫu bằng `node tests/antigravity.mjs` sau khi cài các phụ thuộc kiểm thử ở trên.
