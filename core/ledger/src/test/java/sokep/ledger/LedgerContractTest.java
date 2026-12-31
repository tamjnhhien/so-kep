package sokep.ledger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import sokep.ledger.PostResult.Posted;
import sokep.ledger.PostResult.Rejected;

/** Những điều hợp đồng bản 2 thêm vào: BAD_ENTRY, giới hạn số an toàn, nghĩa của difference, thứ tự kiểm. */
class LedgerContractTest {
    static final String AN = "Tiền gửi An";
    static final String BINH = "Tiền gửi Bình";
    static final long MAX = Ledger.MAX_AMOUNT;
    static final Rejected BAD_ENTRY = new Rejected(RejectReason.BAD_ENTRY, 0);
    static final Rejected BAD_AMOUNT = new Rejected(RejectReason.BAD_AMOUNT, 0);

    final Ledger ledger = new Ledger();

    static Posting no(String account, long amount) {
        return new Posting(account, Side.NO, amount);
    }

    static Posting co(String account, long amount) {
        return new Posting(account, Side.CO, amount);
    }

    static JournalEntry entry(String requestId, Posting... postings) {
        return new JournalEntry(requestId, "An chuyển cho Bình", Arrays.asList(postings));
    }

    @Nested
    @DisplayName("BAD_ENTRY: bút toán sai hình thì từ chối, không ném lỗi")
    class BadEntry {
        @Test
        @DisplayName("đúng: description rỗng vẫn là chuỗi, ghi được")
        void emptyDescriptionIsFine() {
            var e = new JournalEntry("r1", "", List.of(no(AN, 1), co(BINH, 1)));
            assertEquals(new Posted(1), ledger.post(e));
        }

        @Test
        @DisplayName("vi phạm: entry là null")
        void nullEntry() {
            assertEquals(BAD_ENTRY, ledger.post(null));
        }

        @Test
        @DisplayName("vi phạm: requestId thiếu, rỗng hay chỉ có khoảng trắng")
        void blankRequestId() {
            for (String id : new String[] {null, "", "   ", "\t\n"}) {
                assertEquals(BAD_ENTRY, ledger.post(entry(id, no(AN, 1), co(BINH, 1))), "requestId [" + id + "]");
            }
            assertTrue(ledger.journal().isEmpty());
        }

        @Test
        @DisplayName("vi phạm: account thiếu, rỗng hay chỉ có khoảng trắng")
        void blankAccount() {
            for (String account : new String[] {null, "", "  "}) {
                assertEquals(BAD_ENTRY, ledger.post(entry("r1", no(account, 1), co(BINH, 1))), "account [" + account + "]");
            }
        }

        @Test
        @DisplayName("vi phạm: side không phải NO hay CO")
        void missingSide() {
            assertEquals(BAD_ENTRY, ledger.post(entry("r1", new Posting(AN, null, 1), co(BINH, 1))));
        }

        @Test
        @DisplayName("vi phạm: description không phải chuỗi")
        void missingDescription() {
            assertEquals(BAD_ENTRY, ledger.post(new JournalEntry("r1", null, List.of(no(AN, 1), co(BINH, 1)))));
        }

        @Test
        @DisplayName("vi phạm: postings không phải danh sách, hay có dòng null")
        void missingPostings() {
            assertEquals(BAD_ENTRY, ledger.post(new JournalEntry("r1", "x", null)));
            assertEquals(BAD_ENTRY, ledger.post(entry("r1", no(AN, 1), null)));
        }

        @Test
        @DisplayName("vi phạm: reverse thiếu requestId, kiểm trước cả NOT_FOUND")
        void reverseWithoutRequestId() {
            ledger.post(entry("r1", no(AN, 1), co(BINH, 1)));
            for (String id : new String[] {null, "", " "}) {
                assertEquals(BAD_ENTRY, ledger.reverse(1, id), "requestId [" + id + "]");
            }
            assertEquals(BAD_ENTRY, ledger.reverse(99, ""));
            assertEquals(1, ledger.journal().size());
        }
    }

    @Nested
    @DisplayName("BAD_AMOUNT: tổng một vế hay số dư sau khi ghi không vượt Number.MAX_SAFE_INTEGER")
    class SafeTotals {
        @Test
        @DisplayName("đúng: số dư chạm đúng MAX_SAFE_INTEGER vẫn ghi được")
        void balanceAtMaxIsFine() {
            assertEquals(new Posted(1), ledger.post(entry("r1", no(AN, MAX), co(BINH, MAX))));
            assertEquals(MAX, ledger.balanceOf(AN));
            assertEquals(-MAX, ledger.balanceOf(BINH));
        }

        @Test
        @DisplayName("vi phạm: mỗi dòng hợp lệ nhưng tổng một vế vượt MAX_SAFE_INTEGER")
        void sideTotalTooLarge() {
            var e = entry("r1", no(AN, MAX), no("Tiền mặt", 1), co(BINH, MAX), co("Thu phí", 1));
            assertEquals(BAD_AMOUNT, ledger.post(e));
            assertTrue(ledger.journal().isEmpty());
        }

        @Test
        @DisplayName("vi phạm: 1.100 dòng mỗi dòng MAX_SAFE_INTEGER thì từ chối, không tràn số")
        void thousandMaxLines() {
            List<Posting> lines = new ArrayList<>();
            for (int i = 0; i < 1_100; i++) {
                lines.add(i % 2 == 0 ? no(AN, MAX) : co(BINH, MAX));
            }
            assertEquals(BAD_AMOUNT, ledger.post(new JournalEntry("r1", "Rất nhiều", lines)));
            assertEquals(0, ledger.balanceOf(AN));
        }

        @Test
        @DisplayName("vi phạm: số dư sau khi ghi vượt MAX_SAFE_INTEGER, ở cả hai chiều")
        void balanceTooLarge() {
            ledger.post(entry("r1", no(AN, MAX), co(BINH, MAX)));

            assertEquals(BAD_AMOUNT, ledger.post(entry("r2", no(AN, 1), co("Tiền mặt", 1))));
            assertEquals(BAD_AMOUNT, ledger.post(entry("r3", no("Tiền mặt", 1), co(BINH, 1))));
            assertEquals(MAX, ledger.balanceOf(AN));
            assertEquals(0, ledger.balanceOf("Tiền mặt"));
            assertEquals(1, ledger.journal().size());
        }
    }

    @Nested
    @DisplayName("difference chỉ khác 0 khi UNBALANCED")
    class Difference {
        @Test
        @DisplayName("đúng: UNBALANCED mang số lệch")
        void unbalancedCarriesDifference() {
            assertEquals(new Rejected(RejectReason.UNBALANCED, 7), ledger.post(entry("r1", no(AN, 10), co(BINH, 3))));
        }

        @Test
        @DisplayName("vi phạm: cùng mã, nội dung mới lại lệch, vẫn trả REQUEST_ID_REUSED với difference 0")
        void reusedIdHasZeroDifference() {
            ledger.post(entry("r1", no(AN, 10), co(BINH, 10)));
            assertEquals(new Rejected(RejectReason.REQUEST_ID_REUSED, 0), ledger.post(entry("r1", no(AN, 10), co(BINH, 3))));
        }
    }

    @Nested
    @DisplayName("Thứ tự kiểm: BAD_ENTRY, mã giao dịch, EMPTY, BAD_AMOUNT, UNBALANCED")
    class Order {
        @Test
        @DisplayName("BAD_ENTRY đứng trước mã giao dịch đã dùng")
        void badEntryBeforeRequestId() {
            ledger.post(entry("r1", no(AN, 1), co(BINH, 1)));
            assertEquals(BAD_ENTRY, ledger.post(entry("r1", no(" ", 1), co(BINH, 1))));
        }

        @Test
        @DisplayName("mã giao dịch đứng trước EMPTY")
        void requestIdBeforeEmpty() {
            ledger.post(entry("r1", no(AN, 1), co(BINH, 1)));
            assertEquals(RejectReason.REQUEST_ID_REUSED, assertInstanceOf(Rejected.class, ledger.post(entry("r1"))).reason());
        }

        @Test
        @DisplayName("BAD_AMOUNT đứng trước UNBALANCED")
        void badAmountBeforeUnbalanced() {
            assertEquals(BAD_AMOUNT, ledger.post(entry("r1", no(AN, 0), co(BINH, 5))));
        }

        @Test
        @DisplayName("bút toán bị từ chối không giữ mã: sửa xong gửi lại cùng mã vẫn ghi được")
        void rejectedKeepsNoId() {
            ledger.post(entry("r1", no(AN, MAX), no(AN, MAX), co(BINH, 1)));
            assertEquals(new Posted(1), ledger.post(entry("r1", no(AN, 1), co(BINH, 1))));
        }
    }

    @Nested
    @DisplayName("Bút toán đảo cũng đảo được")
    class ReverseReversal {
        @Test
        @DisplayName("đúng: đảo bút toán đảo thì sổ trở lại như sau bút toán gốc")
        void reverseTheReversal() {
            ledger.post(entry("r1", no(AN, 500), co(BINH, 500)));
            ledger.reverse(1, "dao-1");

            assertEquals(new Posted(3), ledger.reverse(2, "dao-2"));

            PostedEntry newest = ledger.journal().get(0);
            assertEquals(OptionalInt.of(2), newest.reverses());
            assertEquals(List.of(no(AN, 500), co(BINH, 500)), newest.entry().postings());
            assertEquals("An chuyển cho Bình", newest.entry().description());
            assertEquals(500, ledger.balanceOf(AN));
        }

        @Test
        @DisplayName("vi phạm: đảo lại bút toán gốc hay bút toán đảo lần nữa đều ALREADY_REVERSED")
        void eachEntryReversedOnce() {
            ledger.post(entry("r1", no(AN, 500), co(BINH, 500)));
            ledger.reverse(1, "dao-1");
            ledger.reverse(2, "dao-2");

            assertEquals(new Rejected(RejectReason.ALREADY_REVERSED, 0), ledger.reverse(1, "dao-3"));
            assertEquals(new Rejected(RejectReason.ALREADY_REVERSED, 0), ledger.reverse(2, "dao-4"));
            assertEquals(3, ledger.journal().size());
        }
    }
}
