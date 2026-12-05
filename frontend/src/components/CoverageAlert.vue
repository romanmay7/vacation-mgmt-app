<script setup lang="ts">
defineProps<{
  count: number;
  names?: string[];
}>();
</script>

<template>
  <div
    v-if="count >= 1"
    class="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-900"
  >
    Coverage alert: {{ count }} teammate{{ count === 1 ? "" : "s" }} already approved on these dates
    <p v-if="names?.length" class="mt-1 font-normal text-amber-800">
      {{ names.join(", ") }}
    </p>
  </div>
</template>
