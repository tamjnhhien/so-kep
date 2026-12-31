package sokep.js;

import org.teavm.jso.JSObject;
import org.teavm.jso.JSProperty;

/** amount không khai báo ở đây: JsLedger đọc nó qua Number.isSafeInteger để không tin kiểu JS. */
public interface PostingJs extends JSObject {
    @JSProperty
    String getAccount();

    @JSProperty
    String getSide();
}
