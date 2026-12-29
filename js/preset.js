/*
 * Dữ liệu mặc định đóng gói sẵn. Chỉ dùng cho trình duyệt CHƯA có dữ liệu, hoặc khi BTC bấm "Khôi phục mặc định".
 * Sửa file này (rồi tăng ?v= trong index.html và đăng lại web) để đổi dữ liệu cho máy mới.
 * Cố ý không có bố trí số - quà: BTC ghép ngẫu nhiên khi chuẩn bị.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TYL = Object.assign(root.TYL || {}, { preset: factory() });
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return {
    // Mỗi phần tử là một bàn, theo thứ tự bàn 1 đến bàn 6.
    tables: [
      ['Đặng Quang Duy', 'Lê Thùy Dương', 'Nguyễn Chí Linh', 'Bùi Quang Thắng', 'Trần Gia Khánh', 'Trần Bình Minh', 'Nguyễn Thái Dương', 'Nguyễn Thị Nguyệt Minh'],
      ['Nguyễn Quang Huy', 'Thái Thị Huyền', 'Nguyễn Thị Thủy', 'Phạm Văn Dũng', 'Nguyễn Hồng Anh', 'Vũ Thị Thục Hiền', 'Nguyễn Xuân Tự', 'Đoàn Thị Hồng An'],
      ['Vũ Trường Thịnh', 'Đỗ Phương Hoa', 'Dương Kim Sang', 'Nguyễn Hà Nhật Phương', 'Nguyễn Quang Dũng', 'Nguyễn Xuân Thành', 'Trần Hải Ngọc', 'Trần Quang Bảo', 'Nguyễn Ngọc Hải', 'Đỗ Thị Thảo'],
      ['Nguyễn Thị Lanh', 'Triệu Văn Thành', 'Nguyễn Mạnh Kiên', 'Nguyễn Xuân Anh Vũ', 'Phạm Quang Thắng', 'Lý Đức Vượng', 'Nguyễn Quang Thu Phương', 'Nguyễn Thu Trang', 'Nguyễn Đức Hưng', 'Đoàn Trọng Đại'],
      ['Đồng Chí Hoàng Ba', 'Nguyễn Ngọc Bách', 'Kiều Tiến Anh', 'Nguyễn Mai Hoa', 'Đinh Công Trung Kiên', 'Đỗ Hải Hưng', 'Nguyễn Thị Thùy Linh', 'Hoàng Tùng Anh', 'Lê Minh Triết', 'Nguyễn Minh Châu'],
      ['Đặng Thị Minh Phương', 'Lê Quang Huy', 'Đoàn Việt Hưng', 'Trần Mạnh Cường', 'Đoàn Thị Trang', 'Nguyễn Trường Sơn', 'Nguyễn Thế Nhật Minh', 'Đỗ Duy Đức', 'Nguyễn Công Mạnh Khương', 'Lê Bảo Hưng'],
    ],
    premium: { high: 'powerbank', low: 'kettle' },
  };
});
