package sokep.ledger;

/** NO là vế Nợ, CO là vế Có, giữ đúng chữ trong hợp đồng core.d.ts. */
public enum Side {
    NO,
    CO;

    public Side opposite() {
        return this == NO ? CO : NO;
    }
}
