<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import VacationDetailDialog from "@/components/VacationDetailDialog.vue";
import { exportCalendarIcs, listCalendar } from "@/api/vacations";
import { downloadTextFile } from "@/lib/download";
import { apiErrorMessage } from "@/lib/errors";
import {
  WEEKDAY_LABELS,
  formatYmd,
  isToday,
  monthGrid,
  overlapsDay,
  weekDays,
} from "@/lib/dates";
import { useAuthStore } from "@/stores/auth";
import type { Vacation } from "@/types/api";

type CalendarViewMode = "month" | "week";

const auth = useAuthStore();
const view = ref<CalendarViewMode>("month");
const cursor = ref(new Date());
const vacations = ref<Vacation[]>([]);
const loading = ref(false);
const error = ref("");
const selected = ref<Vacation | null>(null);
const dialogOpen = ref(false);
const exporting = ref(false);

const days = computed(() => (view.value === "month" ? monthGrid(cursor.value) : weekDays(cursor.value)));
const rangeFrom = computed(() => formatYmd(days.value[0]));
const rangeTo = computed(() => formatYmd(days.value[days.value.length - 1]));

const heading = computed(() =>
  cursor.value.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    ...(view.value === "week" ? { day: "numeric" } : {}),
  }),
);

function firstName(name: string): string {
  return name.split(" ")[0] ?? name;
}

function pillClass(status: Vacation["status"]): string {
  return status === "APPROVED"
    ? "border-emerald-200 bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
    : "border-amber-200 bg-amber-100 text-amber-900 hover:bg-amber-200";
}

function vacationsOn(day: Date): Vacation[] {
  return vacations.value.filter((item) => overlapsDay(item.startDate, item.endDate, day));
}

function isOutsideMonth(day: Date): boolean {
  return view.value === "month" && day.getMonth() !== cursor.value.getMonth();
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = "";
  try {
    vacations.value = await listCalendar(rangeFrom.value, rangeTo.value);
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    loading.value = false;
  }
}

function goToday(): void {
  cursor.value = new Date();
}

function goPrevious(): void {
  const next = new Date(cursor.value);
  if (view.value === "month") {
    next.setMonth(next.getMonth() - 1, 1);
  } else {
    next.setDate(next.getDate() - 7);
  }
  cursor.value = next;
}

function goNext(): void {
  const next = new Date(cursor.value);
  if (view.value === "month") {
    next.setMonth(next.getMonth() + 1, 1);
  } else {
    next.setDate(next.getDate() + 7);
  }
  cursor.value = next;
}

function openVacation(vacation: Vacation): void {
  selected.value = vacation;
  dialogOpen.value = true;
}

async function downloadIcs(): Promise<void> {
  exporting.value = true;
  error.value = "";
  try {
    const file = await exportCalendarIcs(rangeFrom.value, rangeTo.value);
    downloadTextFile(file.filename, file.content, file.mimeType);
    toast.success("Calendar downloaded");
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    exporting.value = false;
  }
}

watch([view, cursor], () => {
  void load();
}, { immediate: true });
</script>

<template>
  <div class="grid gap-5">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Team calendar</h1>
        <p class="text-sm text-muted-foreground">Approved and pending time off across the team. Rejected requests are hidden.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex rounded-lg border bg-white p-0.5">
          <Button size="sm" :variant="view === 'month' ? 'default' : 'ghost'" @click="view = 'month'">Month</Button>
          <Button size="sm" :variant="view === 'week' ? 'default' : 'ghost'" @click="view = 'week'">Week</Button>
        </div>
        <Button variant="outline" size="sm" @click="goPrevious">Previous</Button>
        <Button variant="outline" size="sm" @click="goToday">Today</Button>
        <Button variant="outline" size="sm" @click="goNext">Next</Button>
        <Button variant="outline" size="sm" :disabled="exporting" @click="downloadIcs">
          {{ exporting ? "Preparing..." : "Download .ics" }}
        </Button>
      </div>
    </div>

    <p class="text-lg font-medium">{{ heading }}</p>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Could not load calendar</AlertTitle>
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <div class="overflow-hidden rounded-xl border bg-white">
      <div class="grid grid-cols-7 border-b bg-zinc-50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <div v-for="label in WEEKDAY_LABELS" :key="label" class="px-2 py-2 text-center">
          {{ label }}
        </div>
      </div>
      <div class="grid grid-cols-7" :class="view === 'week' ? 'auto-rows-[220px]' : 'auto-rows-[118px]'">
        <div
          v-for="day in days"
          :key="formatYmd(day)"
          class="flex min-h-0 flex-col gap-1 border-b border-r p-1.5 last:border-r-0"
          :class="[
            isToday(day) ? 'bg-sky-50 ring-2 ring-inset ring-sky-400' : 'bg-white',
            isOutsideMonth(day) ? 'bg-zinc-50/80' : '',
          ]"
        >
          <div class="flex items-center justify-between px-1">
            <span
              class="text-xs font-medium"
              :class="isToday(day) ? 'text-sky-700' : isOutsideMonth(day) ? 'text-muted-foreground' : 'text-foreground'"
            >
              {{ day.getDate() }}
            </span>
            <span v-if="isToday(day)" class="text-[10px] font-semibold uppercase tracking-wide text-sky-700">Today</span>
          </div>
          <div class="flex min-h-0 flex-col gap-1 overflow-auto">
            <button
              v-for="vacation in vacationsOn(day)"
              :key="`${vacation.id}-${formatYmd(day)}`"
              type="button"
              class="truncate rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium"
              :class="pillClass(vacation.status)"
              @click="openVacation(vacation)"
            >
              {{ firstName(vacation.user.name) }}
            </button>
          </div>
        </div>
      </div>
    </div>
    <p v-if="loading" class="text-sm text-muted-foreground">Refreshing calendar...</p>
  </div>

  <VacationDetailDialog
    :open="dialogOpen"
    :vacation="selected"
    :can-review="auth.isValidator"
    @update:open="dialogOpen = $event"
    @updated="load"
  />
</template>
