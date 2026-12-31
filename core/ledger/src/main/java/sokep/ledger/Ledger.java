package sokep.ledger;

import java.util.List;

/** Sổ cái trong bộ nhớ. Không đọc đồng hồ, không gọi mạng, không biết giao diện. */
public final class Ledger {
    /** Lớn nhất mà Number.isSafeInteger của JavaScript còn chấp nhận. */
    public static final long MAX_AMOUNT = 9_007_199_254_740_991L;

    public PostResult post(JournalEntry entry) {
        throw new UnsupportedOperationException("chưa viết");
    }

    public PostResult reverse(int entryNo, String requestId) {
        throw new UnsupportedOperationException("chưa viết");
    }

    public long balanceOf(String account) {
        throw new UnsupportedOperationException("chưa viết");
    }

    public List<PostedEntry> journal() {
        throw new UnsupportedOperationException("chưa viết");
    }
}
