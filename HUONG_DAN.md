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

Kéo quân để xếp, kéo đồ thả lên quân, kéo quân xuống cửa hàng để bán. Bấm vào quân để xem chỉ số, bấm tên người chơi để soi bàn.

## Rớt mạng

- Ai rớt mạng thì bot đánh hộ, quay lại là tự lấy lại quyền điều khiển.
- Tất cả đều rớt thì đồng hồ dừng chờ.
- Ván lưu ở đầu mỗi vòng. Tắt máy thì chơi lại từ đầu vòng đó.

## Chỉnh số liệu

Tướng, hệ, đồ, giá, tỉ lệ ra tướng đều nằm trong `public/data.js`. Sửa xong chạy:

- `npm test`: kiểm tra không hỏng luật.
- `npm run balance`: cho bot đánh 600 ván, in hạng trung bình của từng tướng, hệ, món đồ. Hạng càng thấp càng mạnh, mức giữa là 4,5.

## Các file

| File | Việc |
|---|---|
| `public/data.js` | Toàn bộ số liệu |
| `public/sim.js` | Bộ đánh trận và chiêu của 36 tướng |
| `game.js` | Vàng, cửa hàng, lên sao, xếp cặp, trừ máu |
| `bot.js` | Bot 3 mức |
| `server.js` | Phòng, đồng hồ, mạng, lưu ván |
| `public/view.js`, `app.js`, `art.js` | Bàn cờ, giao diện, hình vẽ |
