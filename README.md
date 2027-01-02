# Sổ Kép

Ngân hàng mô phỏng, nơi mọi đồng tiền đều phải có hai vế.

- Hồ sơ đầy đủ: [docs/brief.md](docs/brief.md)
- Luật cho AI: [AGENTS.md](AGENTS.md)
- Ghi chú UX tham khảo: [docs/ux-notes.md](docs/ux-notes.md)
- Nhật ký học: [docs/learning.md](docs/learning.md)

## Chạy và kiểm thử

```bash
mise install                          # cài đúng phiên bản Java 21, Maven 3.9, Node 22
make setup                            # tải thư viện Maven và npm
make check                            # chạy test Java (JUnit), test lõi JS và unit test giao diện
make build                            # biên dịch lõi TeaVM và build bản web vào dist/
python3 -m http.server -d dist 8000   # mở http://localhost:8000
```

## Chạy test trình duyệt (Playwright trên bản `dist/`)

Bộ test chạy tự động trên bản tĩnh `dist/` phục vụ dưới đường dẫn `/so-kep/` ở hai kích thước màn hình `360px` và `1360px`:

```bash
make build
npx playwright install chromium       # chỉ cần chạy lần đầu nếu máy chưa có Chromium
npm run test:e2e
```
