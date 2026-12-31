// Kiểm core.js do TeaVM sinh ra đúng hình contract/core.d.ts. Chạy sau khi đã build module js.
import test from "node:test";
import assert from "node:assert/strict";
import { createLedger } from "./target/js/core.js";

const AN = "Tiền gửi An", BINH = "Tiền gửi Bình";
const anToBinh = (requestId, amount) => ({
  requestId, description: "An chuyển cho Bình",
  postings: [{ account: AN, side: "NO", amount }, { account: BINH, side: "CO", amount }],
});

test("Mỗi bút toán có tổng Nợ bằng tổng Có, không cân thì từ chối", async (t) => {
  await t.test("đúng: cân thì POSTED", () => {
    const ledger = createLedger();
    assert.deepEqual(ledger.post(anToBinh("r1", 500000)), { status: "POSTED", entryNo: 1 });
    assert.equal(ledger.balanceOf(AN), 500000);
    assert.equal(ledger.balanceOf(BINH), -500000);
  });
  await t.test("vi phạm: lệch thì REJECTED kèm số lệch", () => {
    const ledger = createLedger();
    const entry = { requestId: "r1", description: "Lệch",
      postings: [{ account: AN, side: "NO", amount: 500000 }, { account: BINH, side: "CO", amount: 450000 }] };
    assert.deepEqual(ledger.post(entry), { status: "REJECTED", reason: "UNBALANCED", difference: 50000 });
    assert.equal(ledger.journal().length, 0);
  });
  await t.test("vi phạm: số không qua Number.isSafeInteger thì BAD_AMOUNT", () => {
    const ledger = createLedger();
    for (const bad of [1.5, NaN, "100", 2 ** 53, -5, 0]) {
      assert.deepEqual(ledger.post(anToBinh("r", bad)), { status: "REJECTED", reason: "BAD_AMOUNT", difference: 0 }, String(bad));
    }
  });
  await t.test("vi phạm: không có dòng nào thì EMPTY", () => {
    const ledger = createLedger();
    assert.deepEqual(ledger.post({ requestId: "r1", description: "", postings: [] }),
      { status: "REJECTED", reason: "EMPTY", difference: 0 });
  });
});

test("Gửi lại cùng một mã giao dịch thì chỉ trừ tiền một lần", async (t) => {
  await t.test("đúng: bấm gửi 5 lần, sổ chỉ ghi một", () => {
    const ledger = createLedger();
    const results = Array.from({ length: 5 }, () => ledger.post(anToBinh("chuyen-1", 200000)));
    assert.deepEqual(results.map((r) => r.status), ["POSTED", "DUPLICATE", "DUPLICATE", "DUPLICATE", "DUPLICATE"]);
    assert.ok(results.every((r) => r.entryNo === 1));
    assert.equal(ledger.balanceOf(AN), 200000);
    assert.equal(ledger.journal().length, 1);
  });
  await t.test("vi phạm: cùng mã khác nội dung thì REQUEST_ID_REUSED", () => {
    const ledger = createLedger();
    ledger.post(anToBinh("chuyen-1", 200000));
    assert.equal(ledger.post(anToBinh("chuyen-1", 300000)).reason, "REQUEST_ID_REUSED");
    assert.equal(ledger.balanceOf(AN), 200000);
  });
});

test("Bút toán đã ghi không sửa, chỉ được đảo bằng bút toán ngược", async (t) => {
  await t.test("đúng: đảo ghi bút toán mới, mới nhất đứng trước", () => {
    const ledger = createLedger();
    ledger.post(anToBinh("r1", 500000));
    assert.deepEqual(ledger.reverse(1, "dao-1"), { status: "POSTED", entryNo: 2 });
    const [newest, original] = ledger.journal();
    assert.equal(newest.entryNo, 2);
    assert.equal(newest.reverses, 1);
    assert.equal(newest.requestId, "dao-1");
    assert.deepEqual(newest.postings, [{ account: AN, side: "CO", amount: 500000 }, { account: BINH, side: "NO", amount: 500000 }]);
    assert.deepEqual(original, { entryNo: 1, ...anToBinh("r1", 500000) });
    assert.ok(!("reverses" in original));
    assert.equal(ledger.balanceOf(AN), 0);
  });
  await t.test("vi phạm: sửa object nhật ký trả ra không đổi được sổ", () => {
    const ledger = createLedger();
    ledger.post(anToBinh("r1", 100));
    const journal = ledger.journal();
    journal[0].postings[0].amount = 999;
    journal.pop();
    assert.equal(ledger.journal()[0].postings[0].amount, 100);
    assert.equal(ledger.balanceOf(AN), 100);
  });
  await t.test("vi phạm: đảo lần hai hay đảo số không có đều bị từ chối", () => {
    const ledger = createLedger();
    ledger.post(anToBinh("r1", 100));
    ledger.reverse(1, "dao-1");
    assert.deepEqual(ledger.reverse(1, "dao-1"), { status: "DUPLICATE", entryNo: 2 });
    assert.equal(ledger.reverse(1, "dao-2").reason, "ALREADY_REVERSED");
    assert.equal(ledger.reverse(9, "dao-9").reason, "NOT_FOUND");
    assert.equal(ledger.reverse(1.5, "dao-x").reason, "NOT_FOUND");
  });
});
