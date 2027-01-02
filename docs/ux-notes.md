# Ghi chú UX tham khảo cho Sổ Kép

## Hai điều học được

1. **Fava — dày thông tin mà vẫn quét nhanh được:** dùng phông chữ số đều cột (`tabular-nums`), căn phải cho cột tiền và phân tầng bằng đường kẻ ngang mảnh thay vì đóng khung từng ô, giúp mắt lướt dọc cột số tiền rất nhanh dù nhiều bút toán đứng sát nhau.
2. **Wise — báo rõ phí và số nhận trước khi bấm gửi:** tách riêng dòng tiền người nhận (`Tiền gửi của Bình`) và dòng phí (`Thu phí chuyển khoản`) ngay trên cùng màn hình nhập lệnh, đối chiếu thẳng với tổng trừ bên người gửi (`Tiền gửi của An`), để người dùng thấy đồng tiền đi đâu trước khi xác nhận.

## Một điều họ làm dở (và cách Sổ Kép làm khác)

- **Fava giấu hai vế bút toán sau dấu chấm mở rộng:** người mới học nhìn nhật ký chỉ thấy một dòng tóm tắt và tổng tiền, không nhận ra ngay rằng mỗi giao dịch bắt buộc có cả vế Nợ lẫn vế Có cân nhau. Sổ Kép luôn hiển thị đủ cả hai vế Nợ và Có trên từng dòng nhật ký — kể cả trên màn hình điện thoại `360px` mà không phải vuốt ngang — và đẩy hai thanh tổng lên làm nhân vật chính để khi lệch là thấy tách ra ngay.
