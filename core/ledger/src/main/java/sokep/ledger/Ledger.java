package sokep.ledger;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Set;
import sokep.ledger.PostResult.Duplicate;
import sokep.ledger.PostResult.Posted;
import sokep.ledger.PostResult.Rejected;

/** Sổ cái trong bộ nhớ. Không đọc đồng hồ, không gọi mạng, không biết giao diện. */
public final class Ledger {
    /** Lớn nhất mà Number.isSafeInteger của JavaScript còn chấp nhận. */
    public static final long MAX_AMOUNT = 9_007_199_254_740_991L;

    private final List<PostedEntry> entries = new ArrayList<>();
    /** Khóa idempotency: mã giao dịch → bút toán đã ghi bằng mã đó. */
    private final Map<String, PostedEntry> byRequestId = new HashMap<>();
    private final Set<Integer> reversed = new HashSet<>();

    public PostResult post(JournalEntry entry) {
        return record(entry, OptionalInt.empty());
    }

    public PostResult reverse(int entryNo, String requestId) {
        if (entryNo < 1 || entryNo > entries.size()) {
            return new Rejected(RejectReason.NOT_FOUND, 0);
        }
        JournalEntry original = entries.get(entryNo - 1).entry();
        List<Posting> flipped = original.postings().stream()
                .map(p -> new Posting(p.account(), p.side().opposite(), p.amount()))
                .toList();
        var reversal = new JournalEntry(requestId, "Đảo bút toán #" + entryNo, flipped);
        return record(reversal, OptionalInt.of(entryNo));
    }

    public long balanceOf(String account) {
        long balance = 0;
        for (PostedEntry posted : entries) {
            for (Posting p : posted.entry().postings()) {
                if (p.account().equals(account)) {
                    balance = Math.addExact(balance, signed(p));
                }
            }
        }
        return balance;
    }

    public List<PostedEntry> journal() {
        List<PostedEntry> newestFirst = new ArrayList<>(entries.size());
        for (int i = entries.size() - 1; i >= 0; i--) {
            newestFirst.add(entries.get(i));
        }
        return List.copyOf(newestFirst);
    }

    private PostResult record(JournalEntry entry, OptionalInt reverses) {
        // Kiểm mã giao dịch trước mọi luật khác: lần gửi lại phải nhận đúng kết quả của lần đầu.
        PostedEntry earlier = byRequestId.get(entry.requestId());
        if (earlier != null) {
            boolean sameContent = earlier.entry().equals(entry) && earlier.reverses().equals(reverses);
            return sameContent
                    ? new Duplicate(earlier.entryNo())
                    : new Rejected(RejectReason.REQUEST_ID_REUSED, differenceOrZero(entry));
        }
        if (entry.postings().isEmpty()) {
            return new Rejected(RejectReason.EMPTY, 0);
        }
        if (!allAmountsValid(entry)) {
            return new Rejected(RejectReason.BAD_AMOUNT, 0);
        }
        long difference = difference(entry);
        if (difference != 0) {
            return new Rejected(RejectReason.UNBALANCED, difference);
        }
        if (reverses.isPresent() && reversed.contains(reverses.getAsInt())) {
            return new Rejected(RejectReason.ALREADY_REVERSED, 0);
        }

        var posted = new PostedEntry(entries.size() + 1, entry, reverses);
        entries.add(posted);
        byRequestId.put(entry.requestId(), posted);
        reverses.ifPresent(reversed::add);
        return new Posted(posted.entryNo());
    }

    private static boolean allAmountsValid(JournalEntry entry) {
        return entry.postings().stream().allMatch(p -> p.amount() > 0 && p.amount() <= MAX_AMOUNT);
    }

    private static long differenceOrZero(JournalEntry entry) {
        return allAmountsValid(entry) ? difference(entry) : 0;
    }

    /** Chỉ gọi khi mọi số tiền hợp lệ; addExact để tràn số thành lỗi thay vì lặng lẽ sai. */
    private static long difference(JournalEntry entry) {
        long sum = 0;
        for (Posting p : entry.postings()) {
            sum = Math.addExact(sum, signed(p));
        }
        return sum;
    }

    private static long signed(Posting p) {
        return p.side() == Side.NO ? p.amount() : -p.amount();
    }
}
