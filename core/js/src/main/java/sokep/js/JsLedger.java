package sokep.js;

import java.util.ArrayList;
import java.util.List;
import org.teavm.jso.JSBody;
import org.teavm.jso.JSExport;
import org.teavm.jso.JSObject;
import org.teavm.jso.core.JSArray;
import sokep.ledger.JournalEntry;
import sokep.ledger.Ledger;
import sokep.ledger.PostResult;
import sokep.ledger.PostResult.Duplicate;
import sokep.ledger.PostResult.Posted;
import sokep.ledger.PostResult.Rejected;
import sokep.ledger.PostedEntry;
import sokep.ledger.Posting;
import sokep.ledger.Side;

/** Cổng giữa trình duyệt và lõi: chỉ đổi hình dữ liệu, mọi luật nằm trong Ledger. */
public final class JsLedger {
    private final Ledger ledger = new Ledger();

    @JSExport
    public JSObject post(JournalEntryJs entry) {
        return toJs(ledger.post(fromJs(entry)));
    }

    @JSExport
    public JSObject reverse(double entryNo, String requestId) {
        int n = (int) entryNo;
        // 1.5 hay NaN không phải số bút toán nào; 0 luôn ra NOT_FOUND.
        return toJs(ledger.reverse(n == entryNo ? n : 0, requestId));
    }

    @JSExport
    public double balanceOf(String account) {
        return ledger.balanceOf(account);
    }

    @JSExport
    public JSArray<JSObject> journal() {
        var result = new JSArray<JSObject>();
        for (PostedEntry posted : ledger.journal()) {
            result.push(toJs(posted));
        }
        return result;
    }

    private static JournalEntry fromJs(JournalEntryJs js) {
        JSArray<PostingJs> postingsJs = js.getPostings();
        List<Posting> postings = new ArrayList<>(postingsJs.getLength());
        for (int i = 0; i < postingsJs.getLength(); i++) {
            PostingJs p = postingsJs.get(i);
            postings.add(new Posting(p.getAccount(), Side.valueOf(p.getSide()), (long) safeAmount(p)));
        }
        return new JournalEntry(js.getRequestId(), js.getDescription(), postings);
    }

    private static JSObject toJs(PostResult result) {
        return switch (result) {
            case Posted(int entryNo) -> accepted("POSTED", entryNo);
            case Duplicate(int entryNo) -> accepted("DUPLICATE", entryNo);
            case Rejected(var reason, long difference) -> rejected(reason.name(), difference);
        };
    }

    private static JSObject toJs(PostedEntry posted) {
        var postings = new JSArray<JSObject>();
        for (Posting p : posted.entry().postings()) {
            postings.push(posting(p.account(), p.side().name(), p.amount()));
        }
        JournalEntry e = posted.entry();
        JSObject js = postedEntry(posted.entryNo(), e.requestId(), e.description(), postings);
        posted.reverses().ifPresent(target -> setReverses(js, target));
        return js;
    }

    /** Số không an toàn thành 0 để Ledger từ chối BAD_AMOUNT như mọi số tiền sai khác. */
    @JSBody(params = "p", script = "return Number.isSafeInteger(p.amount) ? p.amount : 0;")
    private static native double safeAmount(PostingJs p);

    @JSBody(params = {"status", "entryNo"}, script = "return { status: status, entryNo: entryNo };")
    private static native JSObject accepted(String status, int entryNo);

    @JSBody(params = {"reason", "difference"},
            script = "return { status: 'REJECTED', reason: reason, difference: difference };")
    private static native JSObject rejected(String reason, double difference);

    @JSBody(params = {"account", "side", "amount"}, script = "return { account: account, side: side, amount: amount };")
    private static native JSObject posting(String account, String side, double amount);

    @JSBody(params = {"entryNo", "requestId", "description", "postings"},
            script = "return { entryNo: entryNo, requestId: requestId, description: description, postings: postings };")
    private static native JSObject postedEntry(int entryNo, String requestId, String description, JSArray<JSObject> postings);

    @JSBody(params = {"entry", "reverses"}, script = "entry.reverses = reverses;")
    private static native void setReverses(JSObject entry, int reverses);
}
