# Prompt chạy trên máy (Copilot trong WSL): trọn trang Sổ Kép

Bạn làm một mình trong repo này, chạy lệnh và sửa file trực tiếp. Claude sẽ review PR.

## Bước 0: vào đúng repo
Repo: `tamjnhhien/so-kep`. Mọi thứ nằm trong `./project` tính từ thư mục đang mở terminal.

1. `gh auth status --hostname github.com` phải là tài khoản `tamjnhhien`. Khác hoặc chưa đăng nhập thì DỪNG và báo tôi.
2. Chạy:
   ```bash
   [ "$(basename "$PWD")" = project ] || { mkdir -p ./project && cd ./project; }
   for r in web-ci web-template; do if [ -d $r ]; then git -C $r pull --ff-only; else git clone https://github.com/tamjnhhien/$r; fi; done
   bash web-ci/tools/new_repo.sh finance so-kep
   cd so-kep
   ```
   `new_repo.sh` tạo repo, đặt email ẩn danh, bật Pages và chờ CI lần đầu. Repo có sẵn trên GitHub thì nó chỉ clone về, có sẵn trên máy thì nó giữ nguyên.
3. Thư mục có thay đổi chưa commit mà không phải của bạn thì DỪNG và hỏi tôi.
4. Dùng `gh pr create` để mở PR, `gh pr checks --watch` để chờ CI, `gh run view --log-failed` để đọc lỗi.

## Việc cần làm
Đọc `AGENTS.md`, `docs/brief.md`, `contract/`, `docs/design/`. Bạn lo trọn trang này: lõi trong `core/`, giao diện trong `web/`.

**Mục tiêu đợt này, không làm hơn:** Lõi sổ cái và một form bút toán từ chối khi hai vế lệch

**Mở trang ra là làm được ngay:** Ghi một bút toán.
**Tính năng chữ ký:** Nút “bấm gửi 5 lần”: xem 5 request bay vào mà sổ chỉ ghi một. Mẫu đã vẽ sẵn thì làm luôn; chưa có thì chừa chỗ.

### Lõi
- Ngôn ngữ: Java. Cách chạy: Java 21, Spring Boot 3; phần lõi sổ cái tách riêng để biên dịch sang JavaScript bằng TeaVM.
- Kiến trúc: Hexagonal: lõi sổ cái không biết gì về web hay database.
- Mô hình dữ liệu: Account, JournalEntry, Posting, IdempotencyKey, Hold. Database (PostgreSQL) chưa làm ở đợt này; giữ dữ liệu trong bộ nhớ.
- Có `contract/core.d.ts` thì làm đúng theo nó; thấy sai thì ghi vào PR, không tự sửa. Chưa có thì đề xuất bản ngắn nhất rồi DỪNG chờ tôi duyệt.

Luật nghiệp vụ, mỗi luật liên quan tới lát cắt này cần ít nhất một test đúng và một test cố tình vi phạm:
1. Mỗi bút toán có tổng Nợ bằng tổng Có, không cân thì từ chối
2. Gửi lại cùng một mã giao dịch thì chỉ trừ tiền một lần
3. Bút toán đã ghi không sửa, chỉ được đảo bằng bút toán ngược

### Giao diện
- Có `docs/design/mau.html` thì đó là chuẩn: mở trong trình duyệt, bấm hết, đọc `docs/design/README.md`. Dựng lại bằng Vue 3 + CSS Grid, giữ mọi điều "Phải giữ", rồi làm tốt hơn ở phần "Được làm tốt hơn". Chưa có mẫu thì vẽ 2 phác thảo khác hẳn nhau, chụp ảnh, rồi DỪNG để tôi chọn.
- Ẩn dụ: Quyển sổ cái giấy xanh, hai trang mở đối nhau. Che hết chữ vẫn phải đoán ra.
- Bố cục: Nợ bên trái, Có bên phải; hai thanh tổng chạm nhau khi khớp và tách ra khi lệch.
- Điều hướng: Hai tab như bìa hồ sơ: Ghi sổ, Nhật ký.
- Font: IBM Plex Serif, nạp đủ bộ chữ tiếng Việt.
- Màu nền, chữ, chính, nhấn: #dcebd6 · #12382e · #12382e · #b3261e. Chỉ thêm sắc độ của chúng và các màu đã có trong mẫu. Chữ thường đạt tương phản 4,5:1.
- Chuyển động: Chỉ khe giữa hai thanh tổng chuyển động. Tắt khi máy bật giảm chuyển động.
- Tham khảo: Fava (dày thông tin mà vẫn quét nhanh được; điểm dở là giấu hai vế); Wise (báo phí và số nhận trước khi bấm gửi). Ghi vào `docs/ux-notes.md` hai điều học được và một điều họ làm dở. Không chép logo, ảnh, chữ hay bố cục nguyên mẫu.

**Cấm:** Không làm biểu đồ tròn chi tiêu, không giao diện app ví

### Thứ tự
Làm trên nhánh `lat-cat-1` tạo từ `main`. Nếu đã có nhánh hoặc PR `core/lat-cat-1` hay `lat-cat-1` thì đọc và làm tiếp từ đó, không viết lại phần đã xong. **Xong mỗi bước thì commit và push ngay**, để mất phiên cũng không mất việc.

1. **Thử đường ống:** một hàm nhỏ nhất đi hết Java → `dist/core.js` → gọi được trong trình duyệt. Không thông sau 3 cách thử thì DỪNG, báo vướng ở đâu. Không lặng lẽ đổi sang ngôn ngữ khác.
2. **Test trước:** viết test luật nghiệp vụ, chạy và thấy đỏ.
3. **Lõi:** viết cho test xanh. Lõi không gọi giao diện, mạng hay đồng hồ hệ thống.
4. **Giao diện:** dựng theo mẫu, gọi lõi qua đúng một file `web/src/core-client`.
5. **Nối thật:** không còn dữ liệu giả nào thay cho lõi. `make setup`, `make check`, `make build` chạy được từ máy sạch; phiên bản ngôn ngữ khai trong `mise.toml`.
6. **Tự kiểm:** mở bản `dist/` ở 360px và 1360px, bấm hết thao tác, dùng thử bằng bàn phím, so với ảnh trong `docs/design/`, sửa lỗi console. Lưu ảnh vào `docs/shots/`.
7. **Mở PR** vào `main`. Mô tả gồm: đã làm gì; kết quả test dán nguyên văn; ảnh hai kích thước; chỗ khác mẫu và vì sao; chỗ chưa chắc; mục "Đáng học" gồm 3 đặc điểm của Java bạn đã dùng, chỉ đúng file và dòng, và viết bằng JavaScript thì khác thế nào.
8. **Chờ CI.** Đỏ thì đọc log và sửa. Đỏ quá 3 lần thì dừng, tóm tắt cho tôi.

Không tự merge, không `push --force`, không đụng repo khác, không đổi cài đặt repo. Không nói test đã qua nếu chưa chạy.
