<script setup lang="ts">
import { ref, watch } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StatusBadge from "@/components/StatusBadge.vue";
import CoverageAlert from "@/components/CoverageAlert.vue";
import { approveVacation, exportRequestIcs, getActivity, rejectVacation } from "@/api/vacations";
import { downloadTextFile } from "@/lib/download";
import { apiErrorMessage } from "@/lib/errors";
import { formatRange } from "@/lib/dates";
import { calendarDayCount, formatDayCounts, workingDayCount } from "@/lib/workingDays";
import type { Vacation, VacationActivity, VacationAuditAction } from "@/types/api";

const props = defineProps<{
  open: boolean;
  vacation: Vacation | null;
  canReview: boolean;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  updated: [];
}>();

const comment = ref("");
const error = ref("");
const submitting = ref(false);
const exporting = ref(false);
const activity = ref<VacationActivity[]>([]);
const activityError = ref("");
const activityLoading = ref(false);

const actionLabels: Record<VacationAuditAction, string> = {
  CREATED: "Submitted",
  UPDATED: "Updated",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

function dayCounts(vacation: Vacation): string {
  return formatDayCounts(
    vacation.calendarDays ?? calendarDayCount(vacation.startDate, vacation.endDate),
    vacation.workingDays ?? workingDayCount(vacation.startDate, vacation.endDate),
  );
}

function formatTimestamp(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

watch(
  () => [props.open, props.vacation?.id] as const,
  async ([open, id]) => {
    if (open) {
      comment.value = "";
      error.value = "";
      activityError.value = "";
      activity.value = [];
    }
    if (!open || !id) {
      return;
    }
    activityLoading.value = true;
    try {
      activity.value = await getActivity(id);
    } catch (err) {
      activityError.value = apiErrorMessage(err);
    } finally {
      activityLoading.value = false;
    }
  },
);

function close(): void {
  emit("update:open", false);
}

async function approve(): Promise<void> {
  if (!props.vacation) {
    return;
  }
  submitting.value = true;
  error.value = "";
  try {
    await approveVacation(props.vacation.id, comment.value.trim() || undefined);
    toast.success("Request approved");
    emit("updated");
    close();
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

async function reject(): Promise<void> {
  if (!props.vacation) {
    return;
  }
  if (!comment.value.trim()) {
    error.value = "A comment is required to reject a request";
    return;
  }
  submitting.value = true;
  error.value = "";
  try {
    await rejectVacation(props.vacation.id, comment.value.trim());
    toast.success("Request rejected");
    emit("updated");
    close();
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

async function downloadIcs(): Promise<void> {
  if (!props.vacation) {
    return;
  }
  exporting.value = true;
  error.value = "";
  try {
    const file = await exportRequestIcs(props.vacation.id);
    downloadTextFile(file.filename, file.content, file.mimeType);
    toast.success("Calendar event downloaded");
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ vacation?.user.name }}</DialogTitle>
        <DialogDescription>
          {{ vacation ? formatRange(vacation.startDate, vacation.endDate) : "" }}
        </DialogDescription>
      </DialogHeader>

      <div v-if="vacation" class="grid gap-4">
        <div class="flex items-center justify-between gap-3">
          <StatusBadge :status="vacation.status" />
          <p class="text-sm text-muted-foreground">{{ dayCounts(vacation) }}</p>
        </div>
        <CoverageAlert
          :count="vacation.overlappingApprovedCount"
          :names="vacation.overlappingEmployeeNames"
        />
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reason</p>
          <p class="mt-1 text-sm">{{ vacation.reason || "No reason provided" }}</p>
        </div>
        <div v-if="vacation.validatorComment">
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Validator comment</p>
          <p class="mt-1 text-sm">{{ vacation.validatorComment }}</p>
        </div>

        <div class="grid gap-2">
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Activity</p>
          <p v-if="activityError" class="text-sm text-rose-700">{{ activityError }}</p>
          <p v-else-if="activityLoading" class="text-sm text-muted-foreground">Loading activity...</p>
          <p v-else-if="activity.length === 0" class="text-sm text-muted-foreground">No activity recorded yet.</p>
          <ol v-else class="grid gap-3 border-l border-zinc-200 pl-4">
            <li v-for="entry in activity" :key="entry.id" class="grid gap-0.5">
              <p class="text-sm font-medium">
                {{ actionLabels[entry.action] }}
                <span class="font-normal text-muted-foreground">by {{ entry.actor.name }}</span>
              </p>
              <p class="text-xs text-muted-foreground">{{ formatTimestamp(entry.createdAt) }}</p>
              <p v-if="entry.note" class="text-sm">{{ entry.note }}</p>
            </li>
          </ol>
        </div>

        <Alert v-if="error" variant="destructive">
          <AlertTitle>Unable to update</AlertTitle>
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>

        <div v-if="canReview && vacation.status === 'PENDING'" class="grid gap-2">
          <Label for="review-comment">Rejection comment</Label>
          <Textarea
            id="review-comment"
            v-model="comment"
            placeholder="Required when rejecting"
          />
        </div>
      </div>

      <DialogFooter class="gap-2 sm:justify-between">
        <Button
          v-if="vacation?.status === 'APPROVED'"
          type="button"
          variant="outline"
          :disabled="exporting"
          @click="downloadIcs"
        >
          {{ exporting ? "Preparing..." : "Download .ics" }}
        </Button>
        <div v-if="canReview && vacation?.status === 'PENDING'" class="flex flex-wrap gap-2">
          <Button variant="outline" :disabled="submitting" @click="close">Close</Button>
          <Button variant="destructive" :disabled="submitting" @click="reject">Reject</Button>
          <Button :disabled="submitting" @click="approve">Approve</Button>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
