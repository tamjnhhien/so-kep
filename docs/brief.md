# Sổ Kép: Finance

Ngân hàng mô phỏng, nơi mọi đồng tiền đều phải có hai vế.

> Sinh từ `web-ci/catalog`. Muốn đổi bản sắc thì sửa catalog rồi sinh lại, đừng sửa tay ở đây.

## Lát cắt đầu tiên (làm xong mới được mở rộng)
Lõi sổ cái và một form bút toán từ chối khi hai vế lệch

## Tính năng chữ ký
Nút “bấm gửi 5 lần”: xem 5 request bay vào mà sổ chỉ ghi một

Hành động đầu tiên người dùng làm khi mở trang: **Ghi một bút toán**.

## Business
Ngân hàng sống nhờ chênh lệch lãi huy động và cho vay, cộng phí giao dịch. Sai một đồng là mất niềm tin.

Luật nghiệp vụ, mỗi luật phải có ít nhất một test mang đúng tên luật:
1. Mỗi bút toán có tổng Nợ bằng tổng Có, không cân thì từ chối
2. Gửi lại cùng một mã giao dịch thì chỉ trừ tiền một lần
3. Bút toán đã ghi không sửa, chỉ được đảo bằng bút toán ngược

Thuật ngữ cần học: Bút toán kép, Idempotency, Đối soát, Số dư khả dụng

## Tính năng
- Chuyển khoản hai bước
- Tạm giữ tiền rồi quyết toán
- Sao kê có số dư chạy
- Đối soát cuối ngày

## Kỹ thuật
| Phần | Chọn |
|---|---|
| Ngôn ngữ chính | Java |
| Frontend | Vue 3 + CSS Grid |
| Backend | Java 21, Spring Boot 3; phần lõi sổ cái tách riêng để biên dịch sang JavaScript bằng TeaVM |
| Nơi chạy | Bản Pages chạy trong trình duyệt; backend thật chạy bằng Docker Compose |
| Database | PostgreSQL |
| Mô hình dữ liệu | Account, JournalEntry, Posting, IdempotencyKey, Hold |
| Kiến trúc | Hexagonal: lõi sổ cái không biết gì về web hay database |
| Dữ liệu | Sinh dữ liệu bằng seed cố định, không dùng dữ liệu thật |

## Thiết kế
| Phần | Chọn |
|---|---|
| Ẩn dụ | Quyển sổ cái giấy xanh, hai trang mở đối nhau |
| Bố cục | Nợ bên trái, Có bên phải; hai thanh tổng chạm nhau khi khớp và tách ra khi lệch |
| Điều hướng | Hai tab như bìa hồ sơ: Ghi sổ, Nhật ký |
| Font | IBM Plex Serif |
| Màu nền, chữ, chính, nhấn | #dcebd6 · #12382e · #12382e · #b3261e |
| Chuyển động | Chỉ khe giữa hai thanh tổng chuyển động |

Học UX từ: Fava (dày thông tin mà vẫn quét nhanh được; điểm dở là giấu hai vế); Wise (báo phí và số nhận trước khi bấm gửi)

## Cấm ở trang này
Không làm biểu đồ tròn chi tiêu, không giao diện app ví

## Học được gì
Record, sealed interface, transaction isolation, test bằng Testcontainers
