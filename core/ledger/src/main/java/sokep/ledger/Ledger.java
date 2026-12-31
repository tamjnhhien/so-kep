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
    private final Map<String, Long> balances = new HashMap<>();
    private final Set<Integer> reversed = new HashSet<>();

    public PostResult post(JournalEntry entry) {
        if (!wellFormed(entry)) {
            return rejected(RejectReason.BAD_ENTRY);
        }
        return record(entry, OptionalInt.empty());
    }

    public PostResult reverse(int entryNo, String requestId) {
        if (isBlank(requestId)) {
            return rejected(RejectReason.BAD_ENTRY);
        }
        if (entryNo < 1 || entryNo > entries.size()) {
            return rejected(RejectReason.NOT_FOUND);
        }
        JournalEntry original = entries.get(entryNo - 1).entry();
        List<Posting> flipped = original.postings().stream()
                .map(p -> new Posting(p.account(), p.side().opposite(), p.amount()))
                .toList();
        var reversal = new JournalEntry(requestId, original.description(), flipped);
        return record(reversal, OptionalInt.of(entryNo));
    }

    public long balanceOf(String account) {
        return balances.getOrDefault(account, 0L);
    }

    public List<PostedEntry> journal() {
        List<PostedEntry> newestFirst = new ArrayList<>(entries.size());
        for (int i = entries.size() - 1; i >= 0; i--) {
            newestFirst.add(entries.get(i));
        }
        return List.copyOf(newestFirst);
    }

    /** Thứ tự kiểm theo hợp đồng: (BAD_ENTRY đã qua) mã giao dịch, EMPTY, BAD_AMOUNT, UNBALANCED. */
    private PostResult record(JournalEntry entry, OptionalInt reverses) {
        PostedEntry earlier = byRequestId.get(entry.requestId());
        if (earlier != null) {
            boolean sameContent = earlier.entry().equals(entry) && earlier.reverses().equals(reverses);
            return sameContent ? new Duplicate(earlier.entryNo()) : rejected(RejectReason.REQUEST_ID_REUSED);
        }
        if (reverses.isPresent() && reversed.contains(reverses.getAsInt())) {
            return rejected(RejectReason.ALREADY_REVERSED);
        }
        if (entry.postings().isEmpty()) {
            return rejected(RejectReason.EMPTY);
        }
        Totals totals = totals(entry.postings());
        Map<String, Long> updated = totals == null ? null : balancesAfter(entry.postings());
        if (updated == null) {
            return rejected(RejectReason.BAD_AMOUNT);
        }
        long difference = totals.debit() - totals.credit();
        if (difference != 0) {
            return new Rejected(RejectReason.UNBALANCED, difference);
        }

        var posted = new PostedEntry(entries.size() + 1, entry, reverses);
        entries.add(posted);
        byRequestId.put(entry.requestId(), posted);
        balances.putAll(updated);
        reverses.ifPresent(reversed::add);
        return new Posted(posted.entryNo());
    }

    private record Totals(long debit, long credit) {
    }

    /** null khi có số tiền sai hay tổng một vế vượt MAX_AMOUNT. */
    private static Totals totals(List<Posting> postings) {
        long debit = 0;
        long credit = 0;
        for (Posting p : postings) {
            if (p.amount() <= 0 || p.amount() > MAX_AMOUNT) {
                return null;
            }
            // Tổng cũ và số mới đều không quá MAX_AMOUNT (2^53 - 1) nên phép cộng không thể tràn long.
            if (p.side() == Side.NO) {
                debit += p.amount();
            } else {
                credit += p.amount();
            }
            if (debit > MAX_AMOUNT || credit > MAX_AMOUNT) {
                return null;
            }
        }
        return new Totals(debit, credit);
    }

    /** Số dư mới của các tài khoản bị chạm, hoặc null nếu có số dư vượt MAX_AMOUNT. Chỉ gọi sau khi totals hợp lệ. */
    private Map<String, Long> balancesAfter(List<Posting> postings) {
        Map<String, Long> delta = new HashMap<>();
        for (Posting p : postings) {
            delta.merge(p.account(), signed(p), Long::sum);
        }
        Map<String, Long> updated = new HashMap<>();
        for (Map.Entry<String, Long> d : delta.entrySet()) {
            // |số dư cũ| và |delta| đều không quá MAX_AMOUNT, nên tổng không tràn long.
            long next = balanceOf(d.getKey()) + d.getValue();
            if (Math.abs(next) > MAX_AMOUNT) {
                return null;
            }
            updated.put(d.getKey(), next);
        }
        return updated;
    }

    private static boolean wellFormed(JournalEntry entry) {
        if (entry == null || isBlank(entry.requestId()) || entry.description() == null || entry.postings() == null) {
            return false;
        }
        for (Posting p : entry.postings()) {
            if (p == null || isBlank(p.account()) || p.side() == null) {
                return false;
            }
        }
        return true;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static Rejected rejected(RejectReason reason) {
        return new Rejected(reason, 0);
    }

    private static long signed(Posting p) {
        return p.side() == Side.NO ? p.amount() : -p.amount();
    }
}
