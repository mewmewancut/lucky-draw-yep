# Trust Your Luck

Web tĩnh tiếng Việt cho vòng quay may mắn Year End Party: 6 bàn, 6 người chơi, 6 phần quà. HTML/CSS/JS thuần, không backend, không thư viện hay CDN.

## Chạy

Mở `index.html` bằng Chrome, Edge, Firefox hoặc Safari bản mới. Không cần cài đặt hay mạng. Bấm `F` để toàn màn hình.

## Bố trí quà (ban tổ chức, làm trước giờ diễn)

1. **Tắt màn chiếu** (hoặc rút HDMI).
2. Mở **Chuẩn bị** (nút ở góc dưới trái, hoặc thêm `#chuan-bi` vào địa chỉ).
3. Nhập tên từng bàn, mỗi dòng một tên. Tên trùng trong cùng bàn bị chặn; trùng giữa các bàn chỉ cảnh báo.
4. Chọn **món giá trị cao nhất và thấp nhất** (dành cho vòng cuối). Bấm **Xếp ngẫu nhiên** (không cần mở khu vực kín, đáp án vẫn giấu), rồi **Mở khu vực kín** để xem và bỏ phong bì; hoặc tự chọn quà cho số 1–6 trong đó.
5. Bỏ quà vào phong bì thật **đúng như trên màn hình**, rồi bấm **Giấu đáp án**.
6. Kiểm tra cột bên phải báo "Sẵn sàng quay".

Sau khi quay, danh sách và bố trí quà bị khóa.

## Thao tác MC

| Bước | Việc làm |
|---|---|
| Chào mừng, Luật chơi, Phần quà | Chuyển bằng `←` `→` hoặc bút trình chiếu |
| Quay chọn | **Quay 6 vòng**. Vắng mặt thì bấm **Vắng mặt, quay lại** ở bàn đó (chỉ trước khi chốt số) |
| Rút dây | Ghi số thẻ 1–6 của từng người, **Chốt 6 số thẻ**. Ghi nhầm: **Sửa số thẻ** (xóa các lần đổi đã ghi) |
| Đổi số | **Bắt đầu** 60 giây. Hết giờ, xác nhận với MC rồi kéo số của người này thả vào người kia (hoặc bấm lần lượt hai người). Nhầm thì **Hoàn tác**. Xong bấm **Chốt số** |
| Mở quà | BTC đọc tên ai thì bấm phong bì người đó (4 người, thứ tự tùy ý). Hai người giữ số của món cao nhất/thấp nhất giơ biển GIỮ/ĐỔI; ghi lại rồi mở 2 phong bì cuối |
| Chúc mừng | **Xuất bảng CSV** hoặc **Xuất biên bản** |

Luật được áp dụng: mỗi người đổi tối đa một lần; chỉ đổi khi cả hai đồng ý (MC xác nhận bằng lời). Lựa chọn của hai người cuối là lượt thêm, **chỉ đổi khi cả hai chọn ĐỔI**.

**Đặt lại** (đều hỏi xác nhận): nút *Reset* ở thanh dưới (hoặc *Reset lượt chơi* trong Chuẩn bị) xóa kết quả, giữ danh sách và quà, người vắng mặt được đưa lại vào vòng quay; *Xóa toàn bộ dữ liệu* xóa hết.

## Ngẫu nhiên

Mỗi bàn chọn đều một người bằng `crypto.getRandomValues`, có loại phần dư để không lệch xác suất; trình duyệt quá cũ dùng `Math.random`. Kết quả được chọn và lưu trước khi vòng quay chạy, nên tải lại trang không đổi được.

## Triển khai

Đưa `index.html`, `css/`, `js/`, `assets/` lên bất kỳ static hosting nào (Netlify, Vercel, Cloudflare Pages, GitHub Pages, Nginx, IIS). Không có bước build. Đường dẫn đều tương đối nên đặt trong thư mục con vẫn chạy.

## Giới hạn lưu cục bộ

- Dữ liệu nằm trong `localStorage` của đúng trình duyệt, máy và địa chỉ đó. Mở bằng file và mở qua hosting là hai kho khác nhau: **hãy nhập dữ liệu ở đúng nơi sẽ trình chiếu**.
- Chế độ ẩn danh, xóa dữ liệu duyệt web hoặc chính sách công ty có thể làm mất dữ liệu. Xuất kết quả ngay khi xong.
- Không đồng bộ giữa các máy, không có đăng nhập.
- Việc giấu quà **không phải bảo mật**: dữ liệu chỉ được mã hóa base64, ai dùng máy đều xem được. Đừng để người chơi dùng máy điều khiển.
- Nên dùng một tab khi diễn.

## Tùy chỉnh

- Giao diện theo KV "Spark The Impact": màu ở đầu `css/style.css`, font Orbitron và Be Vietnam Pro (giấy phép OFL) trong `assets/fonts/`.
- Tên quà: `GIFTS` trong `js/logic.js`.
- Ảnh sáu phần quà nằm trong `assets/`. Muốn đổi ảnh, chép file mới vào đó và sửa `PHOTOS` trong `js/gifts.js`.
- Logo được vẽ lại gần đúng theo slide. Nên thay bằng file gốc: symbol `logo` trong `index.html`.

## Kiểm thử

```
node --test tests/logic.test.js
```

20 kiểm thử cho luật chơi, ngẫu nhiên, lưu/đọc và xuất file (cần Node 18 trở lên; ứng dụng không cần Node).

Kiểm tra tay trước ngày diễn, trên đúng máy và màn chiếu: chạy trọn một lượt với tên thử, nghe âm thanh, tải lại giữa chừng, tải file CSV, rồi **Xóa toàn bộ dữ liệu** và nhập dữ liệu thật.
