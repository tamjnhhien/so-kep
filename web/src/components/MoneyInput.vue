<script setup>
import { ref } from "vue";
import { cleanPastedMoney, formatMoneyWithCursor } from "../money.js";

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  modelValue: { type: String, required: true },
  error: { type: String, default: "" },
  side: { type: String, default: "NO" },
});

const emit = defineEmits(["update:modelValue"]);
const inputEl = ref(null);
const pasteNote = ref("");

function applyFormatted(rawValue, selectionStart) {
  const el = inputEl.value;
  const { parsed, cursor } = formatMoneyWithCursor(rawValue, selectionStart);
  if (el) {
    // Gán trực tiếp trước khi Vue cập nhật để trình duyệt không kéo con trỏ về cuối chuỗi.
    el.value = parsed.formatted;
    el.setSelectionRange(cursor, cursor);
  }
  emit("update:modelValue", parsed.formatted);
}

function onKeydown(event) {
  const el = inputEl.value;
  if (!el) return;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  if (start == null || end == null || start !== end) return;
  const val = el.value;

  // Khi bấm Backspace ngay sau dấu chấm hàng nghìn, xóa chữ số liền trước dấu chấm để không bị khựng.
  if (event.key === "Backspace" && start > 1 && val[start - 1] === ".") {
    event.preventDefault();
    const nextRaw = val.slice(0, start - 2) + val.slice(start - 1);
    applyFormatted(nextRaw, start - 2);
    return;
  }

  // Khi bấm Delete ngay trước dấu chấm hàng nghìn, xóa chữ số liền sau dấu chấm.
  if (event.key === "Delete" && start < val.length - 1 && val[start] === ".") {
    event.preventDefault();
    const nextRaw = val.slice(0, start) + val.slice(start + 2);
    applyFormatted(nextRaw, start);
  }
}

function onPaste(event) {
  const el = inputEl.value;
  const pasted = event.clipboardData?.getData("text/plain");
  if (!el || !pasted) return;
  event.preventDefault();
  const { text, note } = cleanPastedMoney(pasted);
  pasteNote.value = note;
  if (text === null) return;
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  applyFormatted(el.value.slice(0, start) + text + el.value.slice(end), start + text.length);
}

function onInput(event) {
  pasteNote.value = "";
  const el = event.target;
  applyFormatted(el.value, el.selectionStart);
}
</script>

<template>
  <div class="money-row" :class="[side === 'NO' ? 'money-row--no' : 'money-row--co', { 'money-row--invalid': Boolean(error) }]">
    <div class="money-row__line">
      <label class="money-row__label" :for="id">{{ label }}</label>
      <input
        :id="id"
        ref="inputEl"
        class="money-row__input"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        spellcheck="false"
        :value="modelValue"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${id}-error` : undefined"
        @keydown="onKeydown"
        @input="onInput"
        @paste="onPaste"
      />
    </div>
    <p v-if="error" :id="`${id}-error`" class="money-row__error">
      {{ error }}
    </p>
    <p class="money-row__note" role="status" :data-testid="`${id}-note`">{{ pasteNote }}</p>
  </div>
</template>
