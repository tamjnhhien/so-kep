import test from "node:test";
import assert from "node:assert/strict";
import {
  createSeededLedger,
  entryDisplayTitle,
  explainRejectReason,
  getJournal,
  postEntry,
  postEntryFiveTimes,
  reverseEntry,
} from "./core-client.js";

test("Dữ liệu mẫu nạp bằng post() và reverse() thật, cố định giữa các lần mở", () => {
  const ledgerA = createSeededLedger();
  const ledgerB = createSeededLedger();
  const journalA = getJournal(ledgerA);
  const journalB = getJournal(ledgerB);

  assert.equal(journalA.length, 5);
  assert.deepEqual(journalA.map((e) => e.entryNo), [5, 4, 3, 2, 1]);
  assert.deepEqual(journalA, journalB);

  const reversedRow = journalA.find((e) => e.entryNo === 2);
  assert.equal(reversedRow.reverses, 1);
  assert.equal(entryDisplayTitle(reversedRow), "Đảo bút toán 1");

  // Bút toán 1 đã bị đảo bởi bút toán 2 lúc nạp mẫu nên đảo lại sẽ bị lõi báo ALREADY_REVERSED.
  const secondReverse = reverseEntry(ledgerA, 1, "thu-dao-lai");
  assert.deepEqual(secondReverse, {
    status: "REJECTED",
    reason: "ALREADY_REVERSED",
    difference: 0,
  });
});

test("Gửi cùng lệnh 5 lần gọi post() thật 5 lần, bấm lại vẫn không thêm dòng", () => {
  const ledger = createSeededLedger();
  const entry = {
    requestId: "GD-001",
    description: "An chuyển cho Bình",
    postings: [
      { account: "Tiền gửi của An", side: "NO", amount: 2_005_500 },
      { account: "Tiền gửi của Bình", side: "CO", amount: 2_000_000 },
      { account: "Thu phí chuyển khoản", side: "CO", amount: 5_500 },
    ],
  };

  const firstRun = postEntryFiveTimes(ledger, entry);
  assert.deepEqual(
    firstRun.map((r) => r.status),
    ["POSTED", "DUPLICATE", "DUPLICATE", "DUPLICATE", "DUPLICATE"],
  );
  assert.ok(firstRun.every((r) => r.entryNo === 6));
  assert.equal(getJournal(ledger).length, 6);

  const secondRun = postEntryFiveTimes(ledger, entry);
  assert.deepEqual(
    secondRun.map((r) => r.status),
    ["DUPLICATE", "DUPLICATE", "DUPLICATE", "DUPLICATE", "DUPLICATE"],
  );
  assert.equal(getJournal(ledger).length, 6);
});

test("Mọi RejectReason trong hợp đồng đều có câu tiếng Việt rõ ràng, không lộ mã kỹ thuật", () => {
  const reasons = [
    "BAD_ENTRY",
    "EMPTY",
    "BAD_AMOUNT",
    "UNBALANCED",
    "REQUEST_ID_REUSED",
    "NOT_FOUND",
    "ALREADY_REVERSED",
  ];

  for (const reason of reasons) {
    const msg = explainRejectReason(reason, reason === "UNBALANCED" ? 500 : 0, { entryNo: 5 });
    assert.ok(msg.length > 10, `Thiếu câu giải thích cho ${reason}`);
    for (const rawCode of reasons) {
      assert.ok(!msg.includes(rawCode), `Câu báo cho ${reason} bị lộ mã ${rawCode}: ${msg}`);
    }
  }

  // Khớp chiều difference của lõi: dương = bên Có thiếu, âm = bên Có thừa.
  const ledger = createSeededLedger();
  const resShort = postEntry(ledger, {
    requestId: "lech-1",
    description: "Thiếu Có",
    postings: [
      { account: "Tiền gửi của An", side: "NO", amount: 2_005_500 },
      { account: "Tiền gửi của Bình", side: "CO", amount: 2_005_000 },
    ],
  });
  assert.equal(resShort.difference, 500);
  assert.match(explainRejectReason(resShort.reason, resShort.difference), /thiếu 500 đồng/);

  const resExcess = postEntry(ledger, {
    requestId: "lech-2",
    description: "Thừa Có",
    postings: [
      { account: "Tiền gửi của An", side: "NO", amount: 2_005_000 },
      { account: "Tiền gửi của Bình", side: "CO", amount: 2_005_500 },
    ],
  });
  assert.equal(resExcess.difference, -500);
  assert.match(explainRejectReason(resExcess.reason, resExcess.difference), /thừa 500 đồng/);
});
