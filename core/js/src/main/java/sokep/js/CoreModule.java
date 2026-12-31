package sokep.js;

import org.teavm.jso.JSExport;

public final class CoreModule {
    private CoreModule() {
    }

    @JSExport
    public static JsLedger createLedger() {
        return new JsLedger();
    }
}
