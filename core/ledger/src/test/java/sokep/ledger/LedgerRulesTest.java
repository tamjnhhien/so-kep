package sokep.ledger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import sokep.ledger.PostResult.Duplicate;
import sokep.ledger.PostResult.Posted;
import sokep.ledger.PostResult.Rejected;

class LedgerRulesTest {
    static final String AN = "Tiền gửi An";
    static final String BINH = "Tiền gửi Bình";

    final Ledger ledger = new Ledger();

    static Posting no(String account, long amount) {
        return new Posting(account, Side.NO, amount);
    }

    static Posting co(String account, long amount) {
        return new Posting(account, Side.CO, amount);
    }

    /** An chuyển cho Bình: tiền gửi của An (nợ phải trả của ngân hàng) giảm bên Nợ, của Bình tăng bên Có. */
    static JournalEntry anToBinh(String requestId, long amount) {
        return new JournalEntry(requestId, "An chuyển cho Bình", List.of(no(AN, amount), co(BINH, amount)));
    }

    static Rejected rejected(PostResult result) {
        return assertInstanceOf(Rejected.class, result);
    }

    @Nested
    @DisplayName("Mỗi bút toán có tổng Nợ bằng tổng Có, không cân thì từ chối")
    class Balanced {
        @Test
        @DisplayName("đúng: hai vế bằng nhau thì ghi và cập nhật số dư")
        void balancedEntryIsPosted() {
            PostResult result = ledger.post(anToBinh("r1", 500_000));

            assertEquals(new Posted(1), result);
            assertEquals(500_000, ledger.balanceOf(AN));
            assertEquals(-500_000, ledger.balanceOf(BINH));
        }

        @Test
        @DisplayName("đúng: nhiều dòng mỗi bên vẫn cân thì ghi")
        void splitEntryIsPosted() {
            var entry = new JournalEntry("r1", "An trả Bình kèm phí",
                    List.of(no(AN, 510_000), co(BINH, 500_000), co("Thu phí", 10_000)));

            assertEquals(new Posted(1), ledger.post(entry));
            assertEquals(-10_000, ledger.balanceOf("Thu phí"));
        }

        @Test
        @DisplayName("vi phạm: Nợ nhiều hơn Có thì từ chối, báo đúng số lệch, không ghi gì")
        void unbalancedEntryIsRejected() {
            var entry = new JournalEntry("r1", "Lệch", List.of(no(AN, 500_000), co(BINH, 450_000)));

            assertEquals(new Rejected(RejectReason.UNBALANCED, 50_000), ledger.post(entry));
            assertEquals(0, ledger.balanceOf(AN));
            assertTrue(ledger.journal().isEmpty());
        }

        @Test
        @DisplayName("vi phạm: Có nhiều hơn Nợ thì số lệch âm")
        void moreCreditIsNegativeDifference() {
            var entry = new JournalEntry("r1", "Lệch", List.of(no(AN, 100), co(BINH, 300)));

            assertEquals(-200, rejected(ledger.post(entry)).difference());
        }

        @Test
        @DisplayName("vi phạm: bút toán không có dòng nào thì từ chối EMPTY")
        void emptyEntryIsRejected() {
            var entry = new JournalEntry("r1", "Trống", List.of());

            assertEquals(new Rejected(RejectReason.EMPTY, 0), ledger.post(entry));
        }

        @Test
        @DisplayName("vi phạm: số tiền bằng 0, âm hoặc vượt số nguyên an toàn của JS thì từ chối BAD_AMOUNT")
        void badAmountIsRejected() {
            for (long bad : new long[] {0, -100, Ledger.MAX_AMOUNT + 1}) {
                var entry = new JournalEntry("r" + bad, "Sai số", List.of(no(AN, bad), co(BINH, bad)));
                assertEquals(new Rejected(RejectReason.BAD_AMOUNT, 0), ledger.post(entry), "amount " + bad);
            }
            assertTrue(ledger.journal().isEmpty());
        }
    }

    @Nested
    @DisplayName("Gửi lại cùng một mã giao dịch thì chỉ trừ tiền một lần")
    class Idempotent {
        @Test
        @DisplayName("đúng: bấm gửi 5 lần chỉ ghi một bút toán, bốn lần sau là DUPLICATE")
        void fiveSubmitsPostOnce() {
            assertEquals(new Posted(1), ledger.post(anToBinh("chuyen-1", 200_000)));
            for (int i = 0; i < 4; i++) {
                assertEquals(new Duplicate(1), ledger.post(anToBinh("chuyen-1", 200_000)));
            }

            assertEquals(200_000, ledger.balanceOf(AN));
            assertEquals(1, ledger.journal().size());
        }

        @Test
        @DisplayName("đúng: bút toán bị từ chối không giữ mã, sửa lại rồi gửi cùng mã thì ghi được")
        void rejectedEntryDoesNotConsumeRequestId() {
            var lech = new JournalEntry("r1", "An chuyển cho Bình", List.of(no(AN, 100), co(BINH, 90)));
            ledger.post(lech);

            assertEquals(new Posted(1), ledger.post(anToBinh("r1", 100)));
        }

        @Test
        @DisplayName("vi phạm: cùng mã nhưng khác số tiền thì từ chối REQUEST_ID_REUSED, không trừ thêm")
        void sameIdDifferentContentIsRejected() {
            ledger.post(anToBinh("chuyen-1", 200_000));

            assertEquals(RejectReason.REQUEST_ID_REUSED, rejected(ledger.post(anToBinh("chuyen-1", 300_000))).reason());
            assertEquals(200_000, ledger.balanceOf(AN));
            assertEquals(1, ledger.journal().size());
        }
    }

    @Nested
    @DisplayName("Bút toán đã ghi không sửa, chỉ được đảo bằng bút toán ngược")
    class Immutable {
        @Test
        @DisplayName("đúng: đảo tạo bút toán mới đổi Nợ và Có, bút toán cũ còn nguyên, số dư về 0")
        void reverseAddsOppositeEntry() {
            ledger.post(anToBinh("r1", 500_000));

            assertEquals(new Posted(2), ledger.reverse(1, "dao-1"));

            List<PostedEntry> journal = ledger.journal();
            assertEquals(2, journal.size());
            PostedEntry newest = journal.get(0);
            assertEquals(2, newest.entryNo());
            assertEquals(OptionalInt.of(1), newest.reverses());
            assertEquals(List.of(co(AN, 500_000), no(BINH, 500_000)), newest.entry().postings());
            assertEquals(anToBinh("r1", 500_000), journal.get(1).entry());
            assertEquals(0, ledger.balanceOf(AN));
            assertEquals(0, ledger.balanceOf(BINH));
        }

        @Test
        @DisplayName("đúng: gửi lại lệnh đảo cùng mã thì DUPLICATE, không đảo hai lần")
        void reverseIsIdempotent() {
            ledger.post(anToBinh("r1", 500_000));
            ledger.reverse(1, "dao-1");

            assertEquals(new Duplicate(2), ledger.reverse(1, "dao-1"));
            assertEquals(2, ledger.journal().size());
        }

        @Test
        @DisplayName("vi phạm: sửa danh sách nhật ký hay list đầu vào sau khi ghi đều không đổi được sổ")
        void journalCannotBeEdited() {
            var postings = new ArrayList<>(List.of(no(AN, 100), co(BINH, 100)));
            ledger.post(new JournalEntry("r1", "An chuyển cho Bình", postings));
            postings.set(0, no(AN, 999));

            List<PostedEntry> journal = ledger.journal();
            assertThrows(UnsupportedOperationException.class, journal::clear);
            assertThrows(UnsupportedOperationException.class, () -> journal.get(0).entry().postings().set(0, no(AN, 1)));
            assertEquals(100, ledger.balanceOf(AN));
        }

        @Test
        @DisplayName("vi phạm: đảo lần thứ hai bằng mã khác thì từ chối ALREADY_REVERSED")
        void cannotReverseTwice() {
            ledger.post(anToBinh("r1", 500_000));
            ledger.reverse(1, "dao-1");

            assertEquals(RejectReason.ALREADY_REVERSED, rejected(ledger.reverse(1, "dao-2")).reason());
            assertEquals(2, ledger.journal().size());
        }

        @Test
        @DisplayName("vi phạm: đảo bút toán không tồn tại thì từ chối NOT_FOUND")
        void cannotReverseMissingEntry() {
            assertEquals(RejectReason.NOT_FOUND, rejected(ledger.reverse(7, "dao-7")).reason());
        }
    }

    @Test
    @DisplayName("nhật ký: mới nhất đứng trước")
    void journalIsNewestFirst() {
        ledger.post(anToBinh("r1", 1));
        ledger.post(anToBinh("r2", 2));

        assertEquals(List.of(2, 1), ledger.journal().stream().map(PostedEntry::entryNo).toList());
    }
}
