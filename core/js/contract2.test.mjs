// Hợp đồng bản 2: dữ liệu sai thì trả REJECTED, không bao giờ ném lỗi ra JS.
import test from "node:test";
import assert from "node:assert/strict";
import { createLedger } from "./target/js/core.js";

const AN = "Tiền gửi An", BINH = "Tiền gửi Bình", MAX = Number.MAX_SAFE_INTEGER;
const BAD_ENTRY = { status: "REJECTED", reason: "BAD_ENTRY", difference: 0 };
const BAD_AMOUNT = { status: "REJECTED", reason: "BAD_AMOUNT", difference: 0 };
const ok = (requestId = "r1", amount = 100) => ({
  requestId, description: "An chuyển cho Bình",
  postings: [{ account: AN, side: "NO", amount }, { account: BINH, side: "CO", amount }],
});
const call = (fn) => { let r; assert.doesNotThrow(() => { r = fn(); }); return r; };

test("BAD_ENTRY: bút toán sai hình thì từ chối, không ném lỗi", async (t) => {
  await t.test("đúng: description rỗng vẫn ghi được", () => {
    assert.equal(createLedger().post({ ...ok(), description: "" }).status, "POSTED");
  });
  const cases = {
    "entry null": null,
    "entry undefined": undefined,
    "entry là chuỗi": "r1",
    "thiếu requestId": { ...ok(), requestId: undefined },
    "requestId rỗng": ok(""),
    "requestId toàn khoảng trắng": ok("  \t"),
    "requestId là số": { ...ok(), requestId: 7 },
    "account thiếu": { ...ok(), postings: [{ side: "NO", amount: 1 }, { account: BINH, side: "CO", amount: 1 }] },
    "account toàn khoảng trắng": { ...ok(), postings: [{ account: " ", side: "NO", amount: 1 }, { account: BINH, side: "CO", amount: 1 }] },
    "side viết thường": { ...ok(), postings: [{ account: AN, side: "no", amount: 1 }, { account: BINH, side: "CO", amount: 1 }] },
    "side lạ": { ...ok(), postings: [{ account: AN, side: "DEBIT", amount: 1 }, { account: BINH, side: "CO", amount: 1 }] },
    "description là số": { ...ok(), description: 5 },
    "description thiếu": { requestId: "r1", postings: ok().postings },
    "postings là chuỗi": { ...ok(), postings: "abc" },
    "postings là object": { ...ok(), postings: { length: 2 } },
    "postings có dòng null": { ...ok(), postings: [ok().postings[0], null] },
  };
  for (const [name, entry] of Object.entries(cases)) {
    await t.test(`vi phạm: ${name}`, () => {
      const ledger = createLedger();
      assert.deepEqual(call(() => ledger.post(entry)), BAD_ENTRY);
      assert.equal(ledger.journal().length, 0);
    });
  }
  await t.test("vi phạm: reverse thiếu requestId, kể cả khi số bút toán không có", () => {
    const ledger = createLedger();
    ledger.post(ok());
    for (const id of [undefined, null, "", "  ", 42]) {
      assert.deepEqual(call(() => ledger.reverse(1, id)), BAD_ENTRY, String(id));
    }
    assert.deepEqual(call(() => ledger.reverse(99)), BAD_ENTRY);
    assert.equal(ledger.journal().length, 1);
  });
  await t.test("vi phạm: số bút toán không phải số thì NOT_FOUND, balanceOf nhận rác thì trả 0", () => {
    const ledger = createLedger();
    ledger.post(ok());
    assert.equal(call(() => ledger.reverse("1", "d1")).reason, "NOT_FOUND");
    assert.equal(call(() => ledger.reverse(undefined, "d1")).reason, "NOT_FOUND");
    assert.equal(call(() => ledger.balanceOf(undefined)), 0);
    assert.equal(call(() => ledger.balanceOf(12)), 0);
  });
});

test("BAD_AMOUNT: tổng một vế hay số dư sau khi ghi không vượt MAX_SAFE_INTEGER", async (t) => {
  await t.test("đúng: số dư chạm đúng MAX_SAFE_INTEGER vẫn ghi", () => {
    const ledger = createLedger();
    assert.equal(ledger.post(ok("r1", MAX)).status, "POSTED");
    assert.equal(ledger.balanceOf(AN), MAX);
    assert.equal(ledger.balanceOf(BINH), -MAX);
  });
  await t.test("vi phạm: 1.100 dòng mỗi dòng MAX_SAFE_INTEGER", () => {
    const ledger = createLedger();
    const postings = Array.from({ length: 1100 }, (_, i) => ({ account: i % 2 ? BINH : AN, side: i % 2 ? "CO" : "NO", amount: MAX }));
    assert.deepEqual(call(() => ledger.post({ requestId: "r1", description: "Rất nhiều", postings })), BAD_AMOUNT);
    assert.equal(ledger.journal().length, 0);
  });
  await t.test("vi phạm: số dư sau khi ghi vượt MAX_SAFE_INTEGER", () => {
    const ledger = createLedger();
    ledger.post(ok("r1", MAX));
    assert.deepEqual(ledger.post(ok("r2", 1)), BAD_AMOUNT);
    assert.equal(ledger.balanceOf(AN), MAX);
  });
});

test("difference chỉ khác 0 khi UNBALANCED", async (t) => {
  await t.test("vi phạm: cùng mã khác nội dung, nội dung mới lệch, difference vẫn 0", () => {
    const ledger = createLedger();
    ledger.post(ok("r1", 10));
    const lech = { ...ok("r1"), postings: [{ account: AN, side: "NO", amount: 10 }, { account: BINH, side: "CO", amount: 3 }] };
    assert.deepEqual(ledger.post(lech), { status: "REJECTED", reason: "REQUEST_ID_REUSED", difference: 0 });
  });
  await t.test("vi phạm: đổi thứ tự dòng là khác nội dung", () => {
    const ledger = createLedger();
    ledger.post(ok("r1"));
    const swapped = { ...ok("r1"), postings: [...ok().postings].reverse() };
    assert.equal(ledger.post(swapped).reason, "REQUEST_ID_REUSED");
  });
});

test("Bút toán đảo cũng đảo được", async (t) => {
  await t.test("đúng: đảo bút toán đảo đưa số dư về như sau bút toán gốc", () => {
    const ledger = createLedger();
    ledger.post(ok("r1", 500));
    ledger.reverse(1, "d1");
    assert.deepEqual(ledger.reverse(2, "d2"), { status: "POSTED", entryNo: 3 });
    const [newest] = ledger.journal();
    assert.equal(newest.reverses, 2);
    assert.deepEqual(newest.postings, ok("r1", 500).postings);
    assert.equal(ledger.balanceOf(AN), 500);
  });
  await t.test("vi phạm: mỗi bút toán chỉ đảo được một lần", () => {
    const ledger = createLedger();
    ledger.post(ok("r1", 500));
    ledger.reverse(1, "d1");
    ledger.reverse(2, "d2");
    assert.equal(ledger.reverse(1, "d3").reason, "ALREADY_REVERSED");
    assert.equal(ledger.reverse(2, "d4").reason, "ALREADY_REVERSED");
  });
});
