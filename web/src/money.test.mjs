import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanPastedMoney,
  formatMoneyWithCursor,
  formatVnd,
  MAX_SAFE_AMOUNT,
  parseMoneyInput,
} from "./money.js";

test("Định dạng tiền và dán nhiều kiểu đầu vào", () => {
  assert.equal(formatVnd(2005500), "2.005.500");
  assert.equal(formatVnd(5500), "5.500");
  assert.equal(formatVnd(MAX_SAFE_AMOUNT), "9.007.199.254.740.991");

  const pastedVnd = parseMoneyInput("2.000.000 đ");
  assert.equal(pastedVnd.kind, "valid");
  assert.equal(pastedVnd.value, 2000000);
  assert.equal(pastedVnd.formatted, "2.000.000");

  const pastedPlain = parseMoneyInput("2000000");
  assert.equal(pastedPlain.kind, "valid");
  assert.equal(pastedPlain.value, 2000000);
  assert.equal(pastedPlain.formatted, "2.000.000");
});

test("Trống, số 0, số âm, số quá lớn có câu báo riêng và không sinh NaN", () => {
  const empty = parseMoneyInput("   ");
  assert.equal(empty.kind, "empty");
  assert.match(empty.error, /Chưa nhập/i);
  assert.ok(!empty.formatted.includes("NaN"));

  const zero = parseMoneyInput("0");
  assert.equal(zero.kind, "zero");
  assert.match(zero.error, /lớn hơn 0/i);

  const neg = parseMoneyInput("-2.000.000");
  assert.equal(neg.kind, "negative");
  assert.equal(neg.formatted, "-2.000.000");
  assert.match(neg.error, /không được âm/i);
  assert.ok(!neg.formatted.includes("NaN"));

  const tooBig = parseMoneyInput("9007199254740992");
  assert.equal(tooBig.kind, "too_large");
  assert.equal(tooBig.formatted, "9.007.199.254.740.992");
  assert.match(tooBig.error, /quá lớn/i);
  assert.ok(!tooBig.formatted.includes("NaN"));
});

test("Giữ đúng vị trí con trỏ khi chèn hoặc xóa chữ số giữa 2.005.500", () => {
  // 2.00|5.500 -> gõ thêm 9 -> 2.0095.500 (cursor=5) -> 20.09|5.500 (cursor=5)
  const midInsert = formatMoneyWithCursor("2.0095.500", 5);
  assert.equal(midInsert.parsed.formatted, "20.095.500");
  assert.equal(midInsert.cursor, 5);

  // 2|.005.500 -> gõ thêm 9 -> 29.005.500 (cursor=2) -> 29|.005.500 (cursor=2)
  const afterFirst = formatMoneyWithCursor("29.005.500", 2);
  assert.equal(afterFirst.parsed.formatted, "29.005.500");
  assert.equal(afterFirst.cursor, 2);

  // 2.005|.500 -> gõ thêm 3 -> 2.0053.500 (cursor=6) -> 20.053|.500 (cursor=6)
  const beforeSecondDot = formatMoneyWithCursor("2.0053.500", 6);
  assert.equal(beforeSecondDot.parsed.formatted, "20.053.500");
  assert.equal(beforeSecondDot.cursor, 6);

  // 20.09|5.500 -> xóa 9 -> 20.05.500 (cursor=4) -> 2.00|5.500 (cursor=4)
  const midDelete = formatMoneyWithCursor("20.05.500", 4);
  assert.equal(midDelete.parsed.formatted, "2.005.500");
  assert.equal(midDelete.cursor, 4);

  // 0 -> gõ 5 ở cuối -> "05" (cursor=2) -> "5" (cursor=1)
  const replaceLeadingZero = formatMoneyWithCursor("05", 2);
  assert.equal(replaceLeadingZero.parsed.formatted, "5");
  assert.equal(replaceLeadingZero.cursor, 1);
});

test("Dán số có phần lẻ không được nhân số tiền lên trăm lần", () => {
  const paste = (s) => parseMoneyInput(cleanPastedMoney(s).text).value;
  assert.equal(paste("2.000.000,50"), 2_000_000);
  assert.match(cleanPastedMoney("2.000.000,50").note, /phần lẻ/);
  assert.equal(paste("2,000,000.00"), 2_000_000);
  assert.equal(cleanPastedMoney("2,000,000.00").note, "");
  for (const s of ["2.000.000 đ", "2000000", "2,000,000", "VND 2 000 000"]) assert.equal(paste(s), 2_000_000, s);
  assert.equal(paste("1.000"), 1_000);
  for (const s of ["2 triệu", "1,5 tr", "500k"]) assert.equal(cleanPastedMoney(s).text, null, s);
});

test("Dấu trừ dài chép từ nơi khác vẫn là số âm", () => {
  assert.equal(parseMoneyInput("−500").kind, "negative");
  assert.equal(parseMoneyInput("–500").kind, "negative");
});
