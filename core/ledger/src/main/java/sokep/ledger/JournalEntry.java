package sokep.ledger;

import java.util.List;
import java.util.Objects;

public record JournalEntry(String requestId, String description, List<Posting> postings) {
    public JournalEntry {
        Objects.requireNonNull(requestId, "requestId");
        Objects.requireNonNull(description, "description");
        // Chép ra list bất biến để người gọi sửa list gốc sau khi ghi cũng không đổi được sổ.
        postings = List.copyOf(postings);
    }
}
