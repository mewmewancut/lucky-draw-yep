# Trust Your Luck

Web tĩnh tiếng Việt cho vòng quay may mắn Year End Party: 6 bàn, 6 người chơi, 6 phần quà. HTML/CSS/JS thuần, không backend, không thư viện hay CDN.

## Chạy

Mở `index.html` bằng Chrome, Edge, Firefox hoặc Safari bản mới. Không cần cài đặt hay mạng. Bấm `F` để toàn màn hình.

## Chuẩn bị (ban tổ chức, làm trước giờ diễn)

Trình duyệt mới có sẵn danh sách sáu bàn (8/6/10/10/10/10) và hai món vòng cuối: cao nhất **sạc dự phòng UGREEN**, thấp nhất **ấm siêu tốc Elmich**. Bố trí số - quà **không** có sẵn.

1. **Tắt màn chiếu** (hoặc rút HDMI).
2. Mở **Chuẩn bị** (nút ở góc dưới trái, hoặc thêm `#chuan-bi` vào địa chỉ). Sửa danh sách nếu cần.
3. Bấm **Mở khu vực kín**, rồi **Xếp ngẫu nhiên**.
4. Làm 6 phong bì thật: **ghi chữ A–F bên ngoài, số để bên trong** đúng như dòng "Bỏ số vào phong bì", niêm phong, rồi bấm **Giấu đáp án**.
5. Chuẩn bị 6 dây cùng màu, cùng độ dài; 6 thẻ số; 2 bộ bảng GIỮ/ĐỔI.
6. Kiểm tra cột bên phải báo "Sẵn sàng quay".

Sau khi quay, danh sách và bố trí quà bị khóa.

## Dữ liệu mặc định và đồng bộ

- Chỉnh sửa trong **Chuẩn bị** chỉ lưu trên trình duyệt đó, **không đồng bộ** sang máy khác.
- Nâng cấp web không ghi đè danh sách hay lượt chơi đã lưu. Muốn lấy lại mặc định: **Chuẩn bị → Khôi phục danh sách mặc định** (có xác nhận).
- Đổi dữ liệu cho máy mới: sửa `js/preset.js`, tăng số `?v=` trong `index.html`, rồi đăng lại web.
- `js/preset.js` chứa họ tên thật; đăng lên web công khai thì ai cũng đọc được.

## Thao tác MC

| Bước | Việc làm |
|---|---|
| Chào mừng, Luật chơi | Chuyển bằng `←` `→` hoặc bút trình chiếu |
| Quay chọn | **Quay 6 vòng**. Vắng mặt thì bấm **Vắng mặt, quay lại** ở bàn đó (chỉ trước khi chốt số) |
| Rút dây | Ghi số thẻ 1–6 của từng người, **Chốt 6 số thẻ**. Ghi nhầm: **Sửa số thẻ** (xóa các lần đổi đã ghi) |
| Đổi số | **Bắt đầu** 60 giây (bấm **Bỏ qua** nếu muốn kết thúc sớm). Hết giờ, xác nhận với MC rồi kéo số của người này thả vào người kia (hoặc bấm lần lượt hai người). Nhầm thì **Hoàn tác**. Xong bấm **Chốt số** |
| Mở quà | Mở 4 phong bì quà trung gian (thứ tự tùy ý). Hai người cuối: **Đếm 10 giây**, cùng giơ GIỮ/ĐỔI, ghi lại, **BTC xác nhận**. Mở phong bì quà thấp nhất, rồi phong bì còn lại |
| Chúc mừng | Xem lại sáu người và phần quà |

Luật được áp dụng: mỗi người đổi tối đa một lần; chỉ đổi khi cả hai đồng ý (MC xác nhận bằng lời). Lựa chọn của hai người cuối là lượt thêm, **chỉ đổi khi cả hai chọn ĐỔI**.

**Đặt lại** (đều hỏi xác nhận): nút *Reset* ở thanh dưới (hoặc *Reset lượt chơi* trong Chuẩn bị) xóa kết quả, giữ danh sách và quà, người vắng mặt được đưa lại vào vòng quay; *Xóa toàn bộ dữ liệu* xóa hết.

## Âm thanh (BTC đọc trước giờ diễn)

Âm thanh **mặc định tắt**. Trước giờ diễn: bấm **Âm thanh** ở thanh dưới → **Bật âm thanh** → thử từng bản trên loa thật → chỉnh âm lượng (mặc định 40%). Tắt ngay: nút **Có tiếng / Tắt tiếng** hoặc phím **M**.

| Lúc nào | Tiếng |
|---|---|
| Bấm **Bắt đầu** ở màn chào | Một hồi chuông ngắn |
| **Quay 6 vòng** | Nhạc hồi hộp; dừng quay thì nhạc tắt, một tiếng chúc mừng |
| **Đếm 3 - 2 - 1** ở màn Rút dây (tùy chọn) | Bíp theo nhịp. MC đếm miệng thì không cần bấm |
| 60 giây | Nhạc nền nhỏ; nhấn một lần khi còn 10 giây; chuông hết giờ. **Tạm dừng** thì nhạc dừng theo |
| **Đếm 10 giây** (GIỮ/ĐỔI) | Cue lúc bắt đầu và lúc hết |
| Mở phong bì | Tiếng reveal ngắn; quà cao nhất kêu lớn hơn |
| Mở phong bì cuối cùng | Nhạc chúc mừng, chạy tiếp sang màn cuối |

Nhạc chỉ vào khi BTC vừa bấm. Tải lại trang, đổi màn hay bật lại tiếng **không tự phát lại**. Nếu nhạc 60 giây bị mất giữa chừng: bấm **Tạm dừng** rồi **Chạy tiếp**.

### Nguồn nhạc

Tải ngày 29/12/2026 từ Mixkit, theo [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree): dùng miễn phí cho dự án thương mại và phi thương mại, đăng trên web được; không dùng cho CD/DVD, TV/radio, video game; không remix thành bản nhạc riêng, không nhận là của mình.

| File | Bản gốc | Tác giả | Nguồn |
|---|---|---|---|
| `assets/audio/spin.mp3` | Epical Drums 01 | Grigoriy Nuzhny | https://assets.mixkit.co/music/676/676.mp3 |
| `assets/audio/negotiate.mp3` | Minimal Techno 01 | Alejandro Magaña (A. M.) | https://assets.mixkit.co/music/162/162.mp3 |
| `assets/audio/celebrate.mp3` | Sports Highlights | Ahjay Stelino | https://assets.mixkit.co/music/51/51.mp3 |

**Thay nhạc:** chép file MP3 mới đè lên file cùng tên. Nếu bản mới to hoặc nhỏ hơn hẳn, sửa `gain` trong `js/audio.js`. Hiệu ứng ngắn được tạo bằng code, cũng nằm trong file đó.

## Ngẫu nhiên

Mỗi bàn chọn đều một người bằng `crypto.getRandomValues`, có loại phần dư để không lệch xác suất; trình duyệt quá cũ dùng `Math.random`. Kết quả được chọn và lưu trước khi vòng quay chạy, nên tải lại trang không đổi được.

## Triển khai

Đưa `index.html`, `css/`, `js/`, `assets/` lên bất kỳ static hosting nào (Netlify, Vercel, Cloudflare Pages, GitHub Pages, Nginx, IIS). Không có bước build. Đường dẫn đều tương đối nên đặt trong thư mục con vẫn chạy.

## Giới hạn lưu cục bộ

- Dữ liệu nằm trong `localStorage` của đúng trình duyệt, máy và địa chỉ đó. Mở bằng file và mở qua hosting là hai kho khác nhau: **hãy nhập dữ liệu ở đúng nơi sẽ trình chiếu**.
- Chế độ ẩn danh, xóa dữ liệu duyệt web hoặc chính sách công ty có thể làm mất dữ liệu. Chụp lại màn Chúc mừng ngay khi xong.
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
node --test tests/logic.test.js tests/audio.test.js
```

26 kiểm thử cho luật chơi, ngẫu nhiên, lưu/đọc (cần Node 18 trở lên; ứng dụng không cần Node).

Kiểm tra tay trước ngày diễn, trên đúng máy và màn chiếu: chạy trọn một lượt với tên thử, nghe âm thanh, tải lại giữa chừng, rồi **Xóa toàn bộ dữ liệu** và nhập dữ liệu thật.
