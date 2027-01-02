// Cổng duy nhất giữa giao diện Vue và lõi Java biên dịch bằng TeaVM (contract/core.d.ts).
import { createLedger } from "../../core/js/target/js/core.js";
import { formatVnd, MAX_SAFE_BIGINT } from "./money.js";

/**
 * Dữ liệu mẫu cố định nạp bằng cách gọi post() và reverse() thật lúc mở trang.
 * Mỗi lần mở lại trang đều sinh ra đúng số bút toán 1..5 từ lõi.
 */
const SEED_STEPS = [
  {
    type: "post",
    entry: {
      requestId: "mau-01",
      description: "Hà chuyển cho Linh",
      postings: [
        { account: "Tiền gửi của Hà", side: "NO", amount: 300_000 },
        { account: "Tiền gửi của Linh", side: "CO", amount: 300_000 },
      ],
    },
  },
  {
    type: "reverse",
    targetEntryNo: 1,
    requestId: "mau-02",
  },
  {
    type: "post",
    entry: {
      requestId: "mau-03",
      description: "Trả lãi tiết kiệm",
      postings: [
        { account: "Chi phí lãi", side: "NO", amount: 42_300 },
        { account: "Tiền gửi của An", side: "CO", amount: 42_300 },
      ],
    },
  },
  {
    type: "post",
    entry: {
      requestId: "mau-04",
      description: "Rút tiền ở ATM",
      postings: [
        { account: "Tiền gửi của Dũng", side: "NO", amount: 1_500_000 },
        { account: "Tiền mặt", side: "CO", amount: 1_500_000 },
      ],
    },
  },
  {
    type: "post",
    entry: {
      requestId: "mau-05",
      description: "Nộp tiền tại quầy",
      postings: [
        { account: "Tiền mặt", side: "NO", amount: 5_000_000 },
        { account: "Tiền gửi của Chi", side: "CO", amount: 5_000_000 },
      ],
    },
  },
];

/** Tạo sổ cái mới và nạp sẵn 5 bút toán mẫu bằng chính post() và reverse() của lõi. */
export function createSeededLedger() {
  const ledger = createLedger();
  for (const step of SEED_STEPS) {
    const result =
      step.type === "post"
        ? ledger.post(step.entry)
        : ledger.reverse(step.targetEntryNo, step.requestId);
    if (result.status !== "POSTED") {
      throw new Error(`Không nạp được dữ liệu mẫu (${step.requestId}): ${result.status}`);
    }
  }
  return ledger;
}

/** Tạo sổ cái trống (dùng trong test). */
export function createEmptyLedger() {
  return createLedger();
}

export function postEntry(ledger, entry) {
  return ledger.post(entry);
}

/** Gọi post() thật đúng 5 lần liên tiếp với cùng lệnh và cùng requestId. */
export function postEntryFiveTimes(ledger, entry) {
  return Array.from({ length: 5 }, () => ledger.post(entry));
}

export function reverseEntry(ledger, entryNo, requestId) {
  return ledger.reverse(entryNo, requestId);
}

export function getJournal(ledger) {
  return ledger.journal();
}

export function getBalanceOf(ledger, account) {
  return ledger.balanceOf(account);
}

/**
 * Đổi mọi mã từ chối trong contract/core.d.ts sang câu tiếng Việt dễ hiểu.
 * Giao diện không bao giờ hiển thị trực tiếp mã kỹ thuật như UNBALANCED hay ALREADY_REVERSED.
 */
export function explainRejectReason(reason, difference = 0, { entryNo } = {}) {
  switch (reason) {
    case "BAD_ENTRY":
      return "Bút toán thiếu thông tin bắt buộc hoặc sai định dạng nên sổ không nhận.";
    case "EMPTY":
      return "Bút toán chưa có dòng Nợ hoặc Có nào nên không thể ghi vào sổ.";
    case "BAD_AMOUNT":
      return `Số tiền không hợp lệ hoặc làm tổng/số dư vượt giới hạn an toàn (${formatVnd(MAX_SAFE_BIGINT)} đồng).`;
    case "UNBALANCED":
      if (difference > 0) {
        return `Hai vế chưa khớp: bên Có còn thiếu ${formatVnd(difference)} đồng.`;
      }
      if (difference < 0) {
        return `Hai vế chưa khớp: bên Có đang thừa ${formatVnd(-difference)} đồng.`;
      }
      return "Hai vế Nợ và Có chưa khớp nhau nên sổ từ chối ghi.";
    case "REQUEST_ID_REUSED":
      return "Mã giao dịch này đã được dùng cho một bút toán khác. Hãy lập bút toán mới để lấy mã mới.";
    case "NOT_FOUND":
      return entryNo != null
        ? `Không tìm thấy bút toán số ${entryNo} trong sổ để đảo.`
        : "Không tìm thấy bút toán cần đảo trong sổ.";
    case "ALREADY_REVERSED":
      return entryNo != null
        ? `Bút toán số ${entryNo} đã đảo rồi — mỗi bút toán chỉ được đảo một lần.`
        : "Bút toán này đã đảo rồi — mỗi bút toán chỉ được đảo một lần.";
    default:
      return "Sổ cái từ chối lệnh này vì dữ liệu chưa hợp lệ.";
  }
}

/** Trả tiêu đề hiển thị cho một dòng nhật ký: bút toán đảo tự đặt câu từ trường reverses. */
export function entryDisplayTitle(entry) {
  if (typeof entry.reverses === "number") {
    return `Đảo bút toán ${entry.reverses}`;
  }
  return entry.description;
}

/** Tính tổng số tiền một vế của bút toán đã ghi để hiển thị cột Số tiền trong nhật ký. */
export function entryTotalAmount(entry) {
  let total = 0n;
  for (const p of entry.postings) {
    if (p.side === "NO") {
      total += BigInt(p.amount);
    }
  }
  return total;
}
