# Trừ Tà Hà Thành 👻🏮

Game pixel-art trừ ma trừ tà phong cách đô thị, bối cảnh Hà Nội. Chạy hoàn toàn trên trình duyệt (HTML5 Canvas + JavaScript thuần, không cần cài đặt).

## Chạy game
Mở `index.html` bằng trình duyệt (Chrome/Edge/Firefox). Hoặc chạy server tĩnh:
```bash
python3 -m http.server 8000
```
rồi vào http://localhost:8000

## Điều khiển
| Phím | Chức năng |
|---|---|
| WASD / mũi tên | Đi lại (Shift: chạy) |
| E | Tương tác: vào nhà, mua đồ, nói chuyện, lên tàu, xuống xe |
| J / Space / chuột | Ném bùa (tự ngắm) |
| K | Rung chuông đồng (đẩy lùi + choáng) |
| L | Rắc gạo muối (vòng trừ tà) |
| Q | Vẫy xe buýt tại trạm |
| T (giữ) | Tua nhanh thời gian (chờ tàu/xe, chờ đêm xuống) |
| 1 / 2 | Ăn / uống nhanh |
| M | Bản đồ · I/Tab: túi đồ & nhật ký · Esc: menu · P: tắt tiếng |

## Nội dung
- Bản đồ Hà Nội 360×300 ô: Nhật Tân – Hồ Tây → Linh Đàm – Bến xe Nước Ngầm, Phạm Văn Đồng – Cầu Giấy – Trần Duy Hưng → sang bờ Đông qua cầu Long Biên, Chương Dương, Vĩnh Tuy. ~4.800 công trình sinh thủ tục + hơn 30 địa danh vẽ riêng.
- Vào trong: nhà Ông Ba, cửa hàng tiện lợi, đền chùa, TTTM (sảnh thông tầng) → WinMart (kệ hàng, quầy thu ngân, báo động nếu chưa trả tiền) → rạp phim (mua vé → soát vé → phòng chiếu → xem phim), ga metro, Ga Hà Nội/Long Biên/Gia Lâm, bệnh viện Bạch Mai (+ tầng hầm B2), nhà tù Hỏa Lò.
- Giao thông chạy theo lịch: Metro 2A, Metro 3, 4 tuyến buýt, tàu SE qua phố cà phê đường tàu (rào chắn tự hạ) và cầu Long Biên. Lên xe/tàu sẽ có góc nhìn POV qua cửa sổ.
- 8 vụ án trừ tà với trùm cuối, ma xuất hiện ban đêm, ngày–đêm, lưu tự động.
