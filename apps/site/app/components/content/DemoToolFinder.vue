<script setup lang="ts">
// The four questions of "Choosing a tool" as filters of the comparison list;
// the rules behind each answer are in `utils/toolFilters.ts`.
const answers = defineModel<Record<string, string>>({ required: true });
defineProps<{
  // how many tools each question's answer removes, by question key
  removed: Record<string, number>;
}>();
</script>

<template>
  <div class="grid gap-4 md:grid-cols-2">
    <fieldset
      v-for="q in QUESTIONS"
      :key="q.key"
      class="min-w-0 rounded-lg border border-default p-3"
    >
      <legend class="px-1 text-sm font-medium text-highlighted">
        {{ q.legend }}
      </legend>
      <URadioGroup
        v-model="answers[q.key]"
        :items="q.items"
        size="sm"
        class="mt-1"
      />
      <p v-if="answers[q.key] !== NO_ANSWER" class="mt-2 text-xs text-muted">
        <template v-if="(removed[q.key] ?? 0) > 0">
          Removes {{ removed[q.key] }} of the tools your other answers leave.
        </template>
        <template v-else>
          No change: your other answers already exclude these.
        </template>
      </p>
    </fieldset>
  </div>
</template>
