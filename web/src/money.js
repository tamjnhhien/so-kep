/** Giới hạn nguyên an toàn theo hợp đồng core.d.ts (Number.MAX_SAFE_INTEGER). */
export const MAX_SAFE_AMOUNT = Number.MAX_SAFE_INTEGER;
export const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

/** Định dạng chuỗi chỉ gồm chữ số thành dạng có dấu chấm phân cách hàng nghìn (không đi qua Number để tránh mất độ chính xác). */
export function formatDigitString(digits) {
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Định dạng số nguyên đồng (number hoặc bigint) theo kiểu Việt Nam, luôn không âm cho giá trị tuyệt đối hoặc giữ dấu khi cần. */
export function formatVnd(amount, { signed = false } = {}) {
  if (typeof amount === "bigint") {
    const neg = amount < 0n;
    const abs = neg ? -amount : amount;
    const formatted = formatDigitString(abs.toString());
    return signed && neg ? `-${formatted}` : formatted;
  }
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    return "0";
  }
  const neg = amount < 0;
  const abs = Math.trunc(Math.abs(amount));
  const formatted = formatDigitString(String(abs));
  return signed && neg ? `-${formatted}` : formatted;
}

// Dấu trừ dài hay gặp khi chép từ Word, Excel hoặc trang web.
const toPlainMinus = (text) => text.replace(/[−–]/g, "-");

/**
 * Dọn chuỗi được dán trước khi bỏ dấu chấm phẩy. Nếu không, "2.000.000,50" sẽ thành 200.000.050, gấp trăm lần.
 * Trả về `text` là phần an toàn để chèn (null: không nên chèn) và `note` là câu cần nói với người dùng.
 */
export function cleanPastedMoney(pasted) {
  const text = toPlainMinus(pasted.trim());
  if (/\d\s*(tỷ|tỉ|triệu|tr|nghìn|ngàn|k)(?![\p{L}])/iu.test(text)) {
    return { text: null, note: "Hãy dán số đầy đủ, ví dụ 2.000.000." };
  }
  const withFraction = text.match(/^(\D*\d[\d.,\s]*?)([.,])(\d{1,2})(?=\D*$)/);
  if (!withFraction) return { text, note: "" };
  const fraction = withFraction[3];
  return {
    text: withFraction[1],
    note: Number(fraction) === 0 ? "" : `Đồng không có phần lẻ, đã bỏ ${withFraction[2]}${fraction}.`,
  };
}

/**
 * Phân tích chuỗi người dùng nhập hoặc dán vào ô tiền (vd. "2.000.000 đ", "2000000", "-500", "").
 * Không bao giờ trả về NaN; mỗi trường hợp không hợp lệ có mã loại và câu báo tiếng Việt riêng.
 */
export function parseMoneyInput(rawText) {
  const raw = typeof rawText === "string" ? toPlainMinus(rawText) : "";
  const trimmed = raw.trim();
  const isNegative = trimmed.startsWith("-");
  const rawDigits = raw.replace(/\D/g, "");

  if (!rawDigits) {
    if (isNegative) {
      return {
        kind: "negative",
        formatted: "-",
        value: null,
        bigValue: 0n,
        strippedLeadingZeros: 0,
        error: "Số tiền không được âm. Hãy nhập số nguyên dương.",
      };
    }
    return {
      kind: "empty",
      formatted: "",
      value: null,
      bigValue: 0n,
      strippedLeadingZeros: 0,
      error: "Chưa nhập số tiền.",
    };
  }

  // Bỏ số 0 thừa ở đầu nhưng giữ lại một số 0 nếu toàn bộ là 0, để người dùng thấy rõ số 0 và nhận thông báo riêng.
  const normalizedDigits = rawDigits.replace(/^0+(?=\d)/, "");
  const strippedLeadingZeros = rawDigits.length - normalizedDigits.length;
  const formattedDigits = formatDigitString(normalizedDigits);

  if (isNegative) {
    const bigVal = -BigInt(normalizedDigits);
    return {
      kind: "negative",
      formatted: `-${formattedDigits}`,
      value: null,
      bigValue: bigVal,
      strippedLeadingZeros,
      error: "Số tiền không được âm. Hãy nhập số nguyên dương.",
    };
  }

  const bigVal = BigInt(normalizedDigits);
  if (bigVal === 0n) {
    return {
      kind: "zero",
      formatted: "0",
      value: 0,
      bigValue: 0n,
      strippedLeadingZeros,
      error: "Số tiền phải lớn hơn 0 đồng.",
    };
  }

  if (bigVal > MAX_SAFE_BIGINT) {
    return {
      kind: "too_large",
      formatted: formattedDigits,
      value: null,
      bigValue: bigVal,
      strippedLeadingZeros,
      error: `Số tiền quá lớn, tối đa ${formatVnd(MAX_SAFE_BIGINT)} đồng.`,
    };
  }

  return {
    kind: "valid",
    formatted: formattedDigits,
    value: Number(normalizedDigits),
    bigValue: bigVal,
    strippedLeadingZeros,
    error: "",
  };
}

/**
 * Định dạng lại chuỗi ô tiền và tính vị trí con trỏ mới sao cho khi gõ/sửa ở giữa số
 * (vd. chèn thêm chữ số vào giữa "2.005.500") con trỏ đứng đúng sau ký tự vừa sửa.
 */
export function formatMoneyWithCursor(rawText, selectionStart) {
  const parsed = parseMoneyInput(rawText);
  const raw = typeof rawText === "string" ? toPlainMinus(rawText) : "";
  const cursor = typeof selectionStart === "number" ? Math.max(0, Math.min(selectionStart, raw.length)) : raw.length;
  const beforeCursor = raw.slice(0, cursor);

  const hasLeadingMinus = parsed.formatted.startsWith("-");
  const firstMinusIdx = raw.indexOf("-");
  const minusBeforeCursor = hasLeadingMinus && firstMinusIdx !== -1 && firstMinusIdx < cursor;

  // Đếm số chữ số nằm trước con trỏ trong chuỗi thô, rồi trừ phần số 0 ở đầu đã bị rút gọn trước con trỏ.
  const digitsBeforeCursor = beforeCursor.replace(/\D/g, "").length;
  const leadingZerosRemovedBeforeCursor = Math.min(parsed.strippedLeadingZeros, digitsBeforeCursor);
  const targetDigitsBeforeCursor = Math.max(0, digitsBeforeCursor - leadingZerosRemovedBeforeCursor);

  let seenDigits = 0;
  let newCursor = 0;

  if (hasLeadingMinus) {
    if (!minusBeforeCursor && targetDigitsBeforeCursor === 0) {
      return { parsed, cursor: 0 };
    }
    newCursor = 1;
  }

  if (targetDigitsBeforeCursor === 0) {
    return { parsed, cursor: newCursor };
  }

  for (let i = newCursor; i < parsed.formatted.length; i++) {
    const ch = parsed.formatted[i];
    if (ch >= "0" && ch <= "9") {
      seenDigits++;
      if (seenDigits === targetDigitsBeforeCursor) {
        newCursor = i + 1;
        break;
      }
    }
  }

  if (seenDigits < targetDigitsBeforeCursor) {
    newCursor = parsed.formatted.length;
  }

  return { parsed, cursor: newCursor };
}
