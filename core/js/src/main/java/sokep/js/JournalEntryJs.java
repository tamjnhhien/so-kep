package sokep.js;

import org.teavm.jso.JSObject;
import org.teavm.jso.JSProperty;
import org.teavm.jso.core.JSArray;

/** Hình JournalEntry trong core.d.ts nhìn từ Java; TeaVM đọc thẳng thuộc tính của object JS. */
public interface JournalEntryJs extends JSObject {
    @JSProperty
    String getRequestId();

    @JSProperty
    String getDescription();

    @JSProperty
    JSArray<PostingJs> getPostings();
}
