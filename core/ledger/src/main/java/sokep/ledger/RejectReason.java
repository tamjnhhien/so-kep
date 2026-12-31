package sokep.ledger;

public enum RejectReason {
    UNBALANCED,
    EMPTY,
    BAD_AMOUNT,
    REQUEST_ID_REUSED,
    NOT_FOUND,
    ALREADY_REVERSED
}
