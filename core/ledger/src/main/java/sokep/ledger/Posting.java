package sokep.ledger;

import java.util.Objects;

/** Một dòng của bút toán. Số tiền là số nguyên đồng; kiểm tra hợp lệ nằm ở Ledger để trả lý do từ chối thay vì ném lỗi. */
public record Posting(String account, Side side, long amount) {
    public Posting {
        Objects.requireNonNull(account, "account");
        Objects.requireNonNull(side, "side");
    }
}
