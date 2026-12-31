package sokep.ledger;

/** Kết quả ghi sổ. sealed: chỉ có đúng ba trường hợp này, switch thiếu một trường hợp là lỗi biên dịch. */
public sealed interface PostResult {
    record Posted(int entryNo) implements PostResult {
    }

    /** Cùng requestId và cùng nội dung: trả lại số bút toán cũ, không ghi thêm. */
    record Duplicate(int entryNo) implements PostResult {
    }

    /** difference = tổng Nợ trừ tổng Có; bằng 0 khi chưa tính được (EMPTY, BAD_AMOUNT). */
    record Rejected(RejectReason reason, long difference) implements PostResult {
    }
}
