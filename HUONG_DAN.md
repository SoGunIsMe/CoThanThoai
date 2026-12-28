# Cờ Thần Thoại: hướng dẫn

Cờ tự đánh chủ đề thần thoại Việt Nam, 1 đến 8 người, chỗ trống bot vào thay. Chơi bằng trình duyệt.

## Chạy game

1. Máy chủ phòng cần Node.js 18 trở lên (https://nodejs.org, bản LTS).
2. Bấm đúp `CHOI_GAME.bat`, giữ cửa sổ đen mở. Trình duyệt tự mở `http://localhost:7788`.
3. Nhập tên, bấm **Tạo phòng**, chọn tổng số người, độ khó bot, tốc độ trận rồi **Bắt đầu**.

Chơi một mình với bot thì không cần VPN. Đóng tab là game tự dừng, mở lại link là chơi tiếp.

## Chơi với bạn bè

Bật Radmin VPN (hoặc ZeroTier, Tailscale, Hamachi) trước, rồi chép link ghi tên VPN trong phòng chờ gửi cho bạn bè. Bạn bè chỉ cần VPN và trình duyệt.

Không vào được thì bấm đúp `MO_CONG.bat`, chọn Yes. `DONG_CONG.bat` để gỡ. Game này dùng cổng 7788, chạy song song với StoneAge được.

Người cùng VPN cũng thấy các cổng khác đang mở trên máy chủ phòng. Nên tắt MySQL khi chơi, hoặc làm chủ phòng trên máy cá nhân.

## Phím tắt

| Phím | Việc |
|---|---|
| D | Đổi tướng (2 vàng) |
| F | Mua kinh nghiệm (4 vàng) |
| E | Bán quân đang trỏ |
| Q | Cầm kìm, bấm vào quân để gỡ hết đồ |
| W | Cầm búa, bấm vào món trong túi để đập |
| G, Alt + bấm, nút giữa chuột | Ping lên bàn (4 kiểu) |
| 1 đến 4 | Linh thú tỏ cảm xúc |
| Chuột phải lên bàn | Bảo linh thú chạy tới |
| Esc | Bỏ công cụ đang cầm |

Kéo quân để xếp, kéo đồ thả lên quân, kéo quân xuống cửa hàng để bán. Bấm vào quân để xem chỉ số, bấm tên người chơi để soi bàn.

## Lõi và phiên chợ

- **Lõi:** vòng 2-1, 3-2, 4-2 chọn 1 trong 3, có tác dụng tới hết ván. Có 3 bậc Bạc, Vàng, Ngũ Sắc, cả bàn cùng bậc. Mỗi ô đổi được 1 lần. Hết giờ mà chưa chọn thì game chọn hộ.
- **Phiên chợ:** vòng 4 mỗi chặng, từ chặng 2. Tướng cầm đồ đi vòng quanh, ai ít máu chọn trước, mỗi lượt 2 người, bấm nhanh thì được. Hàng chờ đầy thì tướng quy ra vàng, đồ vẫn được nhận.

- **Đặt trước ở chợ:** chưa tới lượt thì bấm vào tướng muốn lấy, tới lượt là lấy ngay nếu còn.
- **Hàng quý:** từ chặng 3 có 1 suất viền tím, đồ đã ghép sẵn, từ chặng 4 kèm vàng.

## Đồ

- Kéo mảnh lên quân đang có mảnh, hoặc lên mảnh khác trong túi: đang kéo là thấy trước món sắp thành.
- **Kìm** gỡ hết đồ của 1 quân về túi. **Búa** đập món đã ghép ra 2 mảnh, hoặc rèn 1 mảnh thành mảnh khác ngẫu nhiên. Có sẵn 1 cái mỗi loại, từ chặng 3 mỗi chặng thêm 1, giữ tối đa 3.
- Bấm vào quân để xem đồ đề xuất. Món viền xanh là đủ đồ, bấm vào là đeo ngay.

## Xem nhanh

- Trỏ vào hệ: quân hệ đó trên bàn và trong shop sáng lên. Trỏ vào quân: sáng hệ, tầm đánh, đồ hợp trong túi. Trỏ vào tướng trong shop: xem trước hệ sẽ lên bao nhiêu.
- Thẻ **Sắp gặp** bên phải cho biết đối thủ vòng này, bấm vào để soi bàn.
- Số ms ở góc trên là độ trễ tới máy chủ phòng.

## Rớt mạng

- Ai rớt mạng thì bot đánh hộ, quay lại là tự lấy lại quyền điều khiển.
- Tất cả đều rớt thì đồng hồ dừng chờ.
- Ván lưu ở đầu mỗi vòng. Tắt máy thì chơi lại từ đầu vòng đó.

## Chỉnh số liệu

Tướng, hệ, đồ, lõi, phiên chợ, giá, tỉ lệ ra tướng đều nằm trong `public/data.js`. Sửa xong chạy:

- `npm test`: kiểm tra không hỏng luật.
- `npm run balance`: cho bot đánh 600 ván, in hạng trung bình của từng tướng, hệ, món đồ, lõi. Hạng càng thấp càng mạnh, mức giữa là 4,5.

## Các file

| File | Việc |
|---|---|
| `public/data.js` | Toàn bộ số liệu |
| `public/sim.js` | Bộ đánh trận và chiêu của 36 tướng |
| `game.js` | Vàng, cửa hàng, lên sao, lõi, phiên chợ, xếp cặp, trừ máu |
| `bot.js` | Bot 3 mức |
| `server.js` | Phòng, đồng hồ, mạng, lưu ván |
| `public/app.js`, `view.js` | Giao diện, diễn trận đánh |
| `public/scene.js`, `lib/three.js` | Cảnh 3D: máy quay, ánh sáng, cử động |
| `public/models`, `public/img` | Mô hình và ảnh xuất từ Blender |
| `blender/` | Script dựng mô hình: `nhanvat.py` tướng và linh thú, `dodung.py` đồ, `banco.py` bàn cờ |

## Sửa mô hình 3D

Mô hình dựng hoàn toàn bằng script, không có file .blend. Cần Blender 5.x. Sửa file trong `blender/` rồi chạy (khoảng 20 giây):

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/xuat.py
```

Chỉ xuất một phần thì thêm `-- glb`, `-- tuong`, `-- do` hoặc `-- ban`. Người chơi không cần cài Blender. Máy không có WebGL thì game tự lùi về hình phẳng.
