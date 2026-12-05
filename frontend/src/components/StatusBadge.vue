<script setup lang="ts">
import { Badge } from "@/components/ui/badge";
import type { VacationStatus } from "@/types/api";

defineProps<{
  status: VacationStatus;
}>();

const labels: Record<VacationStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const classes: Record<VacationStatus, string> = {
  PENDING: "border-amber-200 bg-amber-100 text-amber-800",
  APPROVED: "border-emerald-200 bg-emerald-100 text-emerald-800",
  REJECTED: "border-rose-200 bg-rose-100 text-rose-800",
};
</script>

<template>
  <Badge variant="outline" :class="classes[status]">
    {{ labels[status] }}
  </Badge>
</template>
