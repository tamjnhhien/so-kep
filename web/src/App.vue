<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import {
  createSeededLedger,
  explainRejectReason,
  getJournal,
  postEntry,
  postEntryFiveTimes,
  reverseEntry,
} from "./core-client.js";
import { formatVnd, MAX_SAFE_BIGINT, parseMoneyInput } from "./money.js";
import MoneyInput from "./components/MoneyInput.vue";
import TotalsBar from "./components/TotalsBar.vue";
import JournalSection from "./components/JournalSection.vue";

const DEFAULT_NO1 = "2.005.500";
const DEFAULT_CO1 = "2.000.000";
const DEFAULT_CO2 = "5.500";

const ledger = createSeededLedger();
const journal = ref(getJournal(ledger));

// Hai phần nằm trên cùng một trang, nên tab sáng theo phần đang xem chứ không chỉ theo lần bấm cuối.
const activeTab = ref("ghi");
function syncTab() {
  const top = document.getElementById("nhat-ky")?.getBoundingClientRect().top ?? Infinity;
  const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  activeTab.value = top < window.innerHeight * 0.4 || (atEnd && top < window.innerHeight) ? "nhat-ky" : "ghi";
}
onMounted(() => {
  // Vue dựng trang sau khi trình duyệt đã tìm #nhat-ky, nên phải tự cuộn tới.
  if (location.hash === "#nhat-ky") document.getElementById("nhat-ky")?.scrollIntoView();
  syncTab();
  // Màn hình cao thấy cả hai phần cùng lúc thì không có gì để cuộn, lúc đó theo địa chỉ và lần bấm.
  if (location.hash === "#nhat-ky") activeTab.value = "nhat-ky";
  addEventListener("scroll", syncTab, { passive: true });
  addEventListener("resize", syncTab);
});
onBeforeUnmount(() => {
  removeEventListener("scroll", syncTab);
  removeEventListener("resize", syncTab);
});

const titleEl = ref(null);
const postButton = ref(null);

const no1Raw = ref(DEFAULT_NO1);
const co1Raw = ref(DEFAULT_CO1);
const co2Raw = ref(DEFAULT_CO2);

let requestCounter = 1;
let reversalCounter = 0;
const requestId = ref("GD-001");

const lastPostedEntryNo = ref(null);
const actionMessage = ref("");
const actionTone = ref("neutral");
const fiveDots = ref([]);
const highlightEntryNo = ref(null);
const reverseFeedback = ref(null);

let dotTimers = [];

function clearDotTimers() {
  for (const id of dotTimers) {
    clearTimeout(id);
  }
  dotTimers = [];
}

onBeforeUnmount(clearDotTimers);

function nextRequestId() {
  requestCounter += 1;
  return `GD-${String(requestCounter).padStart(3, "0")}`;
}

function nextReversalId() {
  reversalCounter += 1;
  return `DAO-${String(reversalCounter).padStart(3, "0")}`;
}

function resetDraftSubmission() {
  clearDotTimers();
  // Lệnh chưa ghi thì vẫn là lệnh đó, giữ nguyên mã; chỉ đổi mã khi sửa một lệnh đã ghi.
  if (lastPostedEntryNo.value !== null) requestId.value = nextRequestId();
  lastPostedEntryNo.value = null;
  actionMessage.value = "";
  actionTone.value = "neutral";
  fiveDots.value = [];
}

function onUpdateNo1(value) {
  if (value === no1Raw.value) return;
  no1Raw.value = value;
  resetDraftSubmission();
}

function onUpdateCo1(value) {
  if (value === co1Raw.value) return;
  co1Raw.value = value;
  resetDraftSubmission();
}

function onUpdateCo2(value) {
  if (value === co2Raw.value) return;
  co2Raw.value = value;
  resetDraftSubmission();
}

const no1Parsed = computed(() => parseMoneyInput(no1Raw.value));
const co1Parsed = computed(() => parseMoneyInput(co1Raw.value));
const co2Parsed = computed(() => parseMoneyInput(co2Raw.value));

const debitTotal = computed(() => no1Parsed.value.bigValue);
const creditTotal = computed(() => co1Parsed.value.bigValue + co2Parsed.value.bigValue);
const difference = computed(() => debitTotal.value - creditTotal.value);

const totalsOverflow = computed(
  () => debitTotal.value > MAX_SAFE_BIGINT || creditTotal.value > MAX_SAFE_BIGINT,
);

const allFieldsValid = computed(
  () =>
    no1Parsed.value.kind === "valid" &&
    co1Parsed.value.kind === "valid" &&
    co2Parsed.value.kind === "valid",
);

const hasInputError = computed(() => !allFieldsValid.value || totalsOverflow.value);
const canSubmit = computed(() => allFieldsValid.value && !totalsOverflow.value && difference.value === 0n);

const nextEntryNo = computed(() => (journal.value[0]?.entryNo ?? 0) + 1);

const draftSubtitle = computed(() => {
  if (lastPostedEntryNo.value !== null) {
    return `Đã ghi bút toán số ${lastPostedEntryNo.value} (mã ${requestId.value}). Bấm ghi lại để thử chống ghi trùng, hoặc lập bút toán mới.`;
  }
  return `Bút toán số ${nextEntryNo.value}, mã ${requestId.value}. Sửa thử một con số để thấy hai vế tách ra.`;
});

const blockedGuidance = computed(() => {
  if (!allFieldsValid.value) {
    if (no1Parsed.value.kind !== "valid") {
      return `Tiền gửi của An: ${no1Parsed.value.error}`;
    }
    if (co1Parsed.value.kind !== "valid") {
      return `Tiền gửi của Bình: ${co1Parsed.value.error}`;
    }
    return `Thu phí chuyển khoản: ${co2Parsed.value.error}`;
  }
  if (totalsOverflow.value) {
    return `Tổng một vế vượt giới hạn an toàn (${formatVnd(MAX_SAFE_BIGINT)} đồng).`;
  }
  if (difference.value > 0n) {
    return `Bên Có còn thiếu ${formatVnd(difference.value)} đồng.`;
  }
  if (difference.value < 0n) {
    return `Bên Có đang thừa ${formatVnd(-difference.value)} đồng.`;
  }
  return "Chưa có số tiền hợp lệ.";
});

const canFixByFeeOnly = computed(
  () =>
    no1Parsed.value.kind === "valid" &&
    co1Parsed.value.kind === "valid" &&
    no1Parsed.value.bigValue > co1Parsed.value.bigValue &&
    no1Parsed.value.bigValue - co1Parsed.value.bigValue <= MAX_SAFE_BIGINT,
);

const fixButtonLabel = computed(() => {
  if (canFixByFeeOnly.value) return "Sửa phí cho khớp";
  if (
    co1Parsed.value.kind === "valid" &&
    co2Parsed.value.kind === "valid" &&
    co1Parsed.value.bigValue + co2Parsed.value.bigValue <= MAX_SAFE_BIGINT
  ) {
    return "Sửa bên Nợ cho khớp";
  }
  return "Khôi phục số mẫu";
});

function buildEntryPayload() {
  return {
    requestId: requestId.value,
    description: "An chuyển cho Bình",
    postings: [
      { account: "Tiền gửi của An", side: "NO", amount: no1Parsed.value.value },
      { account: "Tiền gửi của Bình", side: "CO", amount: co1Parsed.value.value },
      { account: "Thu phí chuyển khoản", side: "CO", amount: co2Parsed.value.value },
    ],
  };
}

function onFixBalance() {
  if (canFixByFeeOnly.value) {
    co2Raw.value = formatVnd(no1Parsed.value.bigValue - co1Parsed.value.bigValue);
  } else if (
    co1Parsed.value.kind === "valid" &&
    co2Parsed.value.kind === "valid" &&
    co1Parsed.value.bigValue + co2Parsed.value.bigValue <= MAX_SAFE_BIGINT
  ) {
    no1Raw.value = formatVnd(co1Parsed.value.bigValue + co2Parsed.value.bigValue);
  } else {
    no1Raw.value = DEFAULT_NO1;
    co1Raw.value = DEFAULT_CO1;
    co2Raw.value = DEFAULT_CO2;
  }
  resetDraftSubmission();
  // Nút vừa bấm biến mất; không dời tiêu điểm thì người dùng bàn phím bị ném về đầu trang.
  nextTick(() => postButton.value?.focus());
}

function onPost() {
  clearDotTimers();
  fiveDots.value = [];

  // Giao diện không tự quyết định ghi được hay không: mọi kết quả lấy trực tiếp từ lõi.
  const result = postEntry(ledger, buildEntryPayload());
  journal.value = getJournal(ledger);

  if (result.status === "POSTED") {
    lastPostedEntryNo.value = result.entryNo;
    highlightEntryNo.value = result.entryNo;
    actionTone.value = "ok";
    actionMessage.value = `Đã ghi bút toán số ${result.entryNo} (mã ${requestId.value}). Muốn sửa thì ghi một bút toán đảo.`;
  } else if (result.status === "DUPLICATE") {
    lastPostedEntryNo.value = result.entryNo;
    highlightEntryNo.value = result.entryNo;
    actionTone.value = "duplicate";
    actionMessage.value = `Lệnh này đã ghi rồi, bút toán số ${result.entryNo} (cùng mã ${requestId.value}) — sổ không thêm dòng.`;
  } else {
    actionTone.value = "error";
    actionMessage.value = explainRejectReason(result.reason, result.difference);
  }
}

function onPostFiveTimes() {
  clearDotTimers();

  const results = postEntryFiveTimes(ledger, buildEntryPayload());
  journal.value = getJournal(ledger);

  const rejected = results.find((r) => r.status === "REJECTED");
  if (rejected) {
    fiveDots.value = [];
    actionTone.value = "error";
    actionMessage.value = explainRejectReason(rejected.reason, rejected.difference);
    return;
  }

  const entryNo = results[0].entryNo;
  const postedCount = results.filter((r) => r.status === "POSTED").length;
  const duplicateCount = results.filter((r) => r.status === "DUPLICATE").length;

  lastPostedEntryNo.value = entryNo;
  highlightEntryNo.value = entryNo;

  if (postedCount === 1 && duplicateCount === 4) {
    actionTone.value = "ok";
    actionMessage.value = `Nhận 5 yêu cầu cùng mã ${requestId.value}: 1 lần ghi (bút toán số ${entryNo}), 4 lần trùng — sổ chỉ thêm một dòng.`;
  } else {
    actionTone.value = "duplicate";
    actionMessage.value = `Gửi lại 5 yêu cầu cùng mã ${requestId.value}: cả 5 lần đều trùng — đã ghi rồi, bút toán số ${entryNo}, không thêm dòng.`;
  }

  const reduceMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const initialDots = results.map((res, idx) => ({
    index: idx + 1,
    status: res.status,
    entryNo: res.entryNo,
    visible: reduceMotion || idx === 0,
  }));
  fiveDots.value = initialDots;

  if (!reduceMotion) {
    for (let i = 1; i < initialDots.length; i++) {
      const timerId = setTimeout(() => {
        if (fiveDots.value[i]) {
          fiveDots.value[i].visible = true;
        }
      }, i * 80);
      dotTimers.push(timerId);
    }
  }
}

function onNewEntry() {
  no1Raw.value = DEFAULT_NO1;
  co1Raw.value = DEFAULT_CO1;
  co2Raw.value = DEFAULT_CO2;
  highlightEntryNo.value = null;
  resetDraftSubmission();
  nextTick(() => titleEl.value?.focus());
}

function onReverse(targetEntryNo) {
  const revRequestId = nextReversalId();
  const result = reverseEntry(ledger, targetEntryNo, revRequestId);
  journal.value = getJournal(ledger);

  if (result.status === "POSTED") {
    highlightEntryNo.value = result.entryNo;
    reverseFeedback.value = {
      entryNo: result.entryNo,
      targetEntryNo,
      tone: "ok",
      text: `Đã lập bút toán số ${result.entryNo} để đảo bút toán ${targetEntryNo}. Bút toán cũ giữ nguyên.`,
    };
  } else if (result.status === "DUPLICATE") {
    highlightEntryNo.value = result.entryNo;
    reverseFeedback.value = {
      entryNo: result.entryNo,
      targetEntryNo,
      tone: "ok",
      text: `Lệnh đảo này đã ghi rồi, bút toán số ${result.entryNo}.`,
    };
  } else {
    reverseFeedback.value = {
      entryNo: targetEntryNo,
      targetEntryNo,
      tone: "error",
      text: explainRejectReason(result.reason, result.difference, { entryNo: targetEntryNo }),
    };
  }
}
</script>

<template>
  <div class="sk-page">
    <header class="sk-header">
      <div class="sk-brand">Sổ Kép</div>
      <nav class="sk-tabs" aria-label="Các phần của sổ">
        <a
          href="#ghi"
          class="sk-tab"
          :class="{ 'sk-tab--active': activeTab === 'ghi' }"
          :aria-current="activeTab === 'ghi' ? 'location' : undefined"
          @click="activeTab = 'ghi'"
        >
          Ghi sổ
        </a>
        <a
          href="#nhat-ky"
          class="sk-tab"
          :class="{ 'sk-tab--active': activeTab === 'nhat-ky' }"
          :aria-current="activeTab === 'nhat-ky' ? 'location' : undefined"
          @click="activeTab = 'nhat-ky'"
        >
          Nhật ký
        </a>
      </nav>
    </header>

    <main id="ghi" class="sk-main">
      <div class="entry-banner">
        <h1 ref="titleEl" class="entry-title" tabindex="-1">An chuyển cho Bình</h1>
        <p class="entry-meta" data-testid="entry-meta">{{ draftSubtitle }}</p>
      </div>

      <div class="ledger-spread">
        <section class="ledger-page ledger-page--debit" aria-label="Bên Nợ">
          <div class="ledger-page__head">
            <h2 class="ledger-page__title">Nợ</h2>
            <span class="ledger-page__hint">ngân hàng bớt nợ An</span>
          </div>

          <MoneyInput
            id="no1"
            label="Tiền gửi của An"
            side="NO"
            :model-value="no1Raw"
            :error="no1Parsed.error"
            @update:model-value="onUpdateNo1"
          />

          <div class="ledger-rule-spacer" aria-hidden="true"></div>
        </section>

        <section class="ledger-page ledger-page--credit" aria-label="Bên Có">
          <div class="ledger-page__head">
            <h2 class="ledger-page__title">Có</h2>
            <span class="ledger-page__hint">ngân hàng nợ Bình thêm, và thu phí</span>
          </div>

          <MoneyInput
            id="co1"
            label="Tiền gửi của Bình"
            side="CO"
            :model-value="co1Raw"
            :error="co1Parsed.error"
            @update:model-value="onUpdateCo1"
          />

          <MoneyInput
            id="co2"
            label="Thu phí chuyển khoản"
            side="CO"
            :model-value="co2Raw"
            :error="co2Parsed.error"
            @update:model-value="onUpdateCo2"
          />
        </section>
      </div>

      <TotalsBar
        :debit-total="debitTotal"
        :credit-total="creditTotal"
        :difference="difference"
        :is-balanced="canSubmit"
        :has-input-error="hasInputError"
      />

      <div class="action-bar" data-testid="action-bar">
        <template v-if="canSubmit">
          <div class="action-buttons">
            <button ref="postButton" type="button" class="btn-primary" data-testid="btn-post" @click="onPost">
              Ghi vào sổ
            </button>
            <button type="button" class="btn-outline" data-testid="btn-post-5" @click="onPostFiveTimes">
              Gửi cùng lệnh này 5 lần
            </button>
            <button
              v-if="lastPostedEntryNo !== null"
              type="button"
              class="btn-outline"
              data-testid="btn-new-entry"
              @click="onNewEntry"
            >
              Lập bút toán mới
            </button>
          </div>

          <p
            class="action-message"
            :class="{ 'action-message--error': actionTone === 'error' }"
            role="status"
            aria-live="polite"
            data-testid="action-message"
          >
            {{ actionMessage || "Hai vế khớp nhau." }}
          </p>

          <div
            v-if="fiveDots.length"
            class="five-dots"
            aria-label="Kết quả 5 lần gửi cùng một mã giao dịch"
            data-testid="five-dots"
          >
            <span
              v-for="dot in fiveDots"
              :key="dot.index"
              class="five-dot-item"
              :class="{ 'five-dot-item--hidden': !dot.visible }"
              :data-status="dot.status"
              :data-visible="dot.visible ? 'true' : 'false'"
              data-testid="five-dot"
            >
              <span
                class="five-dot"
                role="img"
                :class="dot.status === 'POSTED' ? 'five-dot--posted' : 'five-dot--duplicate'"
                :aria-label="`Lần ${dot.index}: ${dot.status === 'POSTED' ? 'đã ghi vào sổ' : 'trùng mã, bỏ qua'}`"
              >
                {{ dot.index }}
              </span>
              <span class="five-dot-caption" aria-hidden="true">
                {{ dot.status === "POSTED" ? "ghi" : "trùng" }}
              </span>
            </span>
          </div>
        </template>

        <template v-else>
          <strong class="blocked-message" data-testid="blocked-message">
            Chưa ghi được. {{ blockedGuidance }}
          </strong>
          <button type="button" class="btn-outline" data-testid="btn-fix" @click="onFixBalance">
            {{ fixButtonLabel }}
          </button>
        </template>
      </div>
    </main>

    <JournalSection
      :entries="journal"
      :highlight-entry-no="highlightEntryNo"
      :reverse-feedback="reverseFeedback"
      @reverse="onReverse"
    />
  </div>
</template>
