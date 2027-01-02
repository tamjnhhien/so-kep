package sokep.ledger;

/** Một dòng của bút toán. Kiểm tra hợp lệ nằm ở Ledger để trả lý do từ chối thay vì ném lỗi; side null nghĩa là không phải NO hay CO. */
public record Posting(String account, Side side, long amount) {
}
