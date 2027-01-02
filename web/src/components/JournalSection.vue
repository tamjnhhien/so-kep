<script setup>
import { entryDisplayTitle, entryTotalAmount } from "../core-client.js";
import { formatVnd } from "../money.js";

const props = defineProps({
  entries: { type: Array, required: true },
  highlightEntryNo: { type: Number, default: null },
  reverseFeedback: { type: Object, default: null },
});

const emit = defineEmits(["reverse"]);

function formatSideAccounts(postings, side) {
  const matched = postings.filter((p) => p.side === side);
  if (matched.length <= 1) {
    return matched.map((p) => p.account).join(", ");
  }
  return matched.map((p) => `${p.account} (${formatVnd(p.amount)})`).join(", ");
}
</script>

<template>
  <section id="nhat-ky" class="journal-section" aria-labelledby="journal-heading">
    <h2 id="journal-heading" class="journal-heading">Nhật ký, luôn thấy cả hai vế</h2>

    <p
      v-if="reverseFeedback"
      class="journal-feedback"
      :class="reverseFeedback.tone === 'error' ? 'journal-feedback--error' : 'journal-feedback--ok'"
      role="status"
      aria-live="polite"
      data-testid="reverse-feedback"
    >
      {{ reverseFeedback.text }}
    </p>

    <div class="journal-table">
      <div class="journal-head" aria-hidden="true">
        <span>Số</span>
        <span>Diễn giải</span>
        <span>Nợ</span>
        <span>Có</span>
        <span class="journal-head__amount">Số tiền (đồng)</span>
        <span class="journal-head__action">Đảo</span>
      </div>

      <ul class="journal-list" aria-label="Danh sách bút toán đã ghi" data-testid="journal-list">
        <li
          v-for="entry in entries"
          :key="entry.entryNo"
          class="journal-row"
          :class="{ 'journal-row--highlight': entry.entryNo === highlightEntryNo }"
          :data-entry-no="entry.entryNo"
          data-testid="journal-row"
        >
          <div class="journal-cell journal-cell--no">
            <span class="journal-mobile-prefix" aria-hidden="true">#</span>{{ entry.entryNo }}
          </div>
          <div class="journal-cell journal-cell--title">
            {{ entryDisplayTitle(entry) }}
          </div>
          <div class="journal-cell journal-cell--debit">
            <span class="journal-side-tag">Nợ</span>
            <span>{{ formatSideAccounts(entry.postings, "NO") }}</span>
          </div>
          <div class="journal-cell journal-cell--credit">
            <span class="journal-side-tag">Có</span>
            <span>{{ formatSideAccounts(entry.postings, "CO") }}</span>
          </div>
          <div class="journal-cell journal-cell--amount">
            {{ formatVnd(entryTotalAmount(entry)) }}
          </div>
          <div class="journal-cell journal-cell--action">
            <button
              type="button"
              class="btn-reverse"
              :aria-label="`Đảo bút toán ${entry.entryNo}`"
              :data-testid="`reverse-btn-${entry.entryNo}`"
              @click="emit('reverse', entry.entryNo)"
            >
              Đảo
            </button>
          </div>
        </li>
      </ul>
    </div>

    <p class="journal-footnote">Ngân hàng mô phỏng để học, dữ liệu mẫu cố định.</p>
  </section>
</template>
