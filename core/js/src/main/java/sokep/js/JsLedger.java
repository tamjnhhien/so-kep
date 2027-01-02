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

    // Tham số là JSObject chứ không phải String hay double: JS có thể gửi bất cứ thứ gì, cổng tự kiểm kiểu.
    @JSExport
    public JSObject post(JSObject entry) {
        return toJs(ledger.post(fromJs(entry)));
    }

    @JSExport
    public JSObject reverse(JSObject entryNo, JSObject requestId) {
        return toJs(ledger.reverse((int) positiveInt(entryNo), asString(requestId)));
    }

    @JSExport
    public double balanceOf(JSObject account) {
        return ledger.balanceOf(asString(account));
    }

    @JSExport
    public JSArray<JSObject> journal() {
        var result = new JSArray<JSObject>();
        for (PostedEntry posted : ledger.journal()) {
            result.push(toJs(posted));
        }
        return result;
    }

    /** Trường sai kiểu thành null để Ledger trả BAD_ENTRY. */
    private static JournalEntry fromJs(JSObject js) {
        if (!isObject(js)) {
            return null;
        }
        JSArray<JSObject> postingsJs = arrayField(js, "postings");
        List<Posting> postings = null;
        if (postingsJs != null) {
            postings = new ArrayList<>(postingsJs.getLength());
            for (int i = 0; i < postingsJs.getLength(); i++) {
                JSObject p = postingsJs.get(i);
                postings.add(isObject(p)
                        ? new Posting(stringField(p, "account"), side(stringField(p, "side")), (long) safeAmount(p))
                        : null);
            }
        }
        return new JournalEntry(stringField(js, "requestId"), stringField(js, "description"), postings);
    }

    private static Side side(String s) {
        if ("NO".equals(s)) {
            return Side.NO;
        }
        return "CO".equals(s) ? Side.CO : null;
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
    private static native double safeAmount(JSObject p);

    /** 0 khi không phải số nguyên dương vừa int; Ledger trả NOT_FOUND cho số 0. */
    @JSBody(params = "x", script = "return Number.isSafeInteger(x) && x > 0 && x <= 2147483647 ? x : 0;")
    private static native double positiveInt(JSObject x);

    @JSBody(params = "x", script = "return x !== null && typeof x === 'object' && !Array.isArray(x);")
    private static native boolean isObject(JSObject x);

    @JSBody(params = "x", script = "return typeof x === 'string' ? x : null;")
    private static native String asString(JSObject x);

    @JSBody(params = {"o", "key"}, script = "var v = o[key]; return typeof v === 'string' ? v : null;")
    private static native String stringField(JSObject o, String key);

    @JSBody(params = {"o", "key"}, script = "var v = o[key]; return Array.isArray(v) ? v : null;")
    private static native JSArray<JSObject> arrayField(JSObject o, String key);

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
