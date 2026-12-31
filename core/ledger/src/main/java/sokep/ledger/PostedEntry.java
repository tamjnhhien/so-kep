package sokep.ledger;

import java.util.Objects;
import java.util.OptionalInt;

/** Bút toán đã vào sổ. reverses có giá trị khi đây là bút toán đảo của bút toán số đó. */
public record PostedEntry(int entryNo, JournalEntry entry, OptionalInt reverses) {
    public PostedEntry {
        Objects.requireNonNull(entry, "entry");
        Objects.requireNonNull(reverses, "reverses");
    }
}
