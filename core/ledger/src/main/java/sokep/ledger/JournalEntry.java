package sokep.ledger;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Trường nào thiếu (null) thì Ledger trả BAD_ENTRY; record không tự ném lỗi. */
public record JournalEntry(String requestId, String description, List<Posting> postings) {
    public JournalEntry {
        // Chép ra để người gọi sửa list gốc sau khi ghi cũng không đổi được sổ; List.copyOf sẽ ném lỗi nếu có dòng null.
        postings = postings == null ? null : Collections.unmodifiableList(new ArrayList<>(postings));
    }
}
