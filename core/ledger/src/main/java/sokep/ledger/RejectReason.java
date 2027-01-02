package sokep.ledger;

public enum RejectReason {
    BAD_ENTRY,
    UNBALANCED,
    EMPTY,
    BAD_AMOUNT,
    REQUEST_ID_REUSED,
    NOT_FOUND,
    ALREADY_REVERSED
}
