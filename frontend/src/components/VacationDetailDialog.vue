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
import { approveVacation, rejectVacation } from "@/api/vacations";
import { apiErrorMessage } from "@/lib/errors";
import { formatRange, inclusiveDays } from "@/lib/dates";
import type { Vacation } from "@/types/api";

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

watch(
  () => props.open,
  (open) => {
    if (open) {
      comment.value = "";
      error.value = "";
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
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ vacation?.user.name }}</DialogTitle>
        <DialogDescription>
          {{ vacation ? formatRange(vacation.startDate, vacation.endDate) : "" }}
        </DialogDescription>
      </DialogHeader>

      <div v-if="vacation" class="grid gap-3">
        <div class="flex items-center justify-between">
          <StatusBadge :status="vacation.status" />
          <p class="text-sm text-muted-foreground">
            {{ inclusiveDays(vacation.startDate, vacation.endDate) }}
            {{ inclusiveDays(vacation.startDate, vacation.endDate) === 1 ? "day" : "days" }}
          </p>
        </div>
        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reason</p>
          <p class="mt-1 text-sm">{{ vacation.reason || "No reason provided" }}</p>
        </div>
        <div v-if="vacation.validatorComment">
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Validator comment</p>
          <p class="mt-1 text-sm">{{ vacation.validatorComment }}</p>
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

      <DialogFooter v-if="canReview && vacation?.status === 'PENDING'">
        <Button variant="outline" :disabled="submitting" @click="close">Close</Button>
        <Button variant="destructive" :disabled="submitting" @click="reject">Reject</Button>
        <Button :disabled="submitting" @click="approve">Approve</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
