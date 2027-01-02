<script setup>
import { computed, ref, watch } from "vue";
import { formatVnd } from "../money.js";

const props = defineProps({
  debitTotal: { type: BigInt, required: true },
  creditTotal: { type: BigInt, required: true },
  difference: { type: BigInt, required: true },
  isBalanced: { type: Boolean, required: true },
  hasInputError: { type: Boolean, required: true },
});

// Giữ lại mức lệch khác 0 gần nhất để lúc khe đang khép lại không loé chữ "lệch 0".
const lastNonZeroDiff = ref(0n);

watch(
  () => props.difference,
  (diff) => {
    if (diff !== 0n) {
      lastNonZeroDiff.value = diff < 0n ? -diff : diff;
    }
  },
  { immediate: true },
);

const balancePhase = computed(() => {
  if (props.isBalanced) return "balanced";
  if (props.difference !== 0n) return "unbalanced";
  return "invalid";
});

// Chỉ phát thông báo cho trình đọc màn hình khi đổi trạng thái giữa khớp và lệch, không đọc lại sau mỗi phím gõ.
const liveAnnouncement = ref("");
watch(balancePhase, (next, prev) => {
  if (!prev || next === prev) return;
  if (next === "balanced") {
    liveAnnouncement.value = "Hai vế đã khớp nhau.";
  } else if (next === "unbalanced") {
    liveAnnouncement.value = "Hai vế đang lệch nhau.";
  } else {
    liveAnnouncement.value = "Số tiền chưa hợp lệ.";
  }
});

const debitText = computed(() => formatVnd(props.debitTotal, { signed: true }));
const creditText = computed(() => formatVnd(props.creditTotal, { signed: true }));
const gapAmountText = computed(() => {
  if (props.difference !== 0n) {
    return formatVnd(props.difference);
  }
  return lastNonZeroDiff.value > 0n ? formatVnd(lastNonZeroDiff.value) : "";
});
const showInvalidGap = computed(() => !props.isBalanced && props.difference === 0n && props.hasInputError);
</script>

<template>
  <div class="totals-band" :class="{ 'totals-band--split': !isBalanced }" data-testid="totals-band">
    <div class="totals-half totals-half--left" data-testid="total-debit">
      <span class="sr-only">Tổng Nợ: </span>{{ debitText }}
    </div>
    <div class="totals-gap" :aria-hidden="isBalanced ? 'true' : undefined" data-testid="totals-gap">
      <template v-if="showInvalidGap">
        <span class="totals-gap__label">chưa hợp lệ</span>
      </template>
      <template v-else>
        <span class="totals-gap__label">lệch</span>
        <b class="totals-gap__amount" data-testid="gap-amount">{{ gapAmountText }}</b>
      </template>
    </div>
    <div class="totals-half totals-half--right" data-testid="total-credit">
      <span class="sr-only">Tổng Có: </span>{{ creditText }}
    </div>
    <div class="sr-only" role="status" aria-live="polite" data-testid="balance-status-live">
      {{ liveAnnouncement }}
    </div>
  </div>
</template>
