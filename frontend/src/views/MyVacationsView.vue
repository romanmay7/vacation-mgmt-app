<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StatusBadge from "@/components/StatusBadge.vue";
import VacationDetailDialog from "@/components/VacationDetailDialog.vue";
import { createVacation, deleteVacation, getBalance, listMine, updateVacation } from "@/api/vacations";
import { apiErrorMessage } from "@/lib/errors";
import { formatRange, todayYmd } from "@/lib/dates";
import { calendarDayCount, formatDayCounts, workingDayCount } from "@/lib/workingDays";
import type { LeaveBalance, Vacation } from "@/types/api";

const requests = ref<Vacation[]>([]);
const balance = ref<LeaveBalance | null>(null);
const loading = ref(false);
const formError = ref("");
const listError = ref("");
const creating = ref(false);

const startDate = ref(todayYmd());
const endDate = ref(todayYmd());
const reason = ref("");

const editing = ref<Vacation | null>(null);
const editOpen = ref(false);
const editStart = ref("");
const editEnd = ref("");
const editReason = ref("");
const editError = ref("");
const saving = ref(false);

const cancelTarget = ref<Vacation | null>(null);
const cancelOpen = ref(false);
const cancelling = ref(false);
const cancelError = ref("");

const selected = ref<Vacation | null>(null);
const detailOpen = ref(false);

const createWorkingDays = computed(() => workingDayCount(startDate.value, endDate.value));
const createCalendarDays = computed(() => calendarDayCount(startDate.value, endDate.value));
const editWorkingDays = computed(() => workingDayCount(editStart.value, editEnd.value));
const editCalendarDays = computed(() => calendarDayCount(editStart.value, editEnd.value));

const remainingAfterCreate = computed(() => {
  if (!balance.value) {
    return null;
  }
  return balance.value.remainingDays - createWorkingDays.value;
});

function dayCounts(request: Vacation): string {
  return formatDayCounts(request.calendarDays ?? calendarDayCount(request.startDate, request.endDate), request.workingDays ?? workingDayCount(request.startDate, request.endDate));
}

async function load(): Promise<void> {
  loading.value = true;
  listError.value = "";
  try {
    const [mine, nextBalance] = await Promise.all([listMine(), getBalance()]);
    requests.value = mine;
    balance.value = nextBalance;
  } catch (err) {
    listError.value = apiErrorMessage(err);
  } finally {
    loading.value = false;
  }
}

async function submitCreate(): Promise<void> {
  creating.value = true;
  formError.value = "";
  try {
    await createVacation({
      startDate: startDate.value,
      endDate: endDate.value,
      reason: reason.value.trim() || null,
    });
    toast.success("Vacation request submitted");
    reason.value = "";
    await load();
  } catch (err) {
    formError.value = apiErrorMessage(err);
  } finally {
    creating.value = false;
  }
}

function openEdit(request: Vacation): void {
  editing.value = request;
  editStart.value = request.startDate;
  editEnd.value = request.endDate;
  editReason.value = request.reason ?? "";
  editError.value = "";
  editOpen.value = true;
}

async function saveEdit(): Promise<void> {
  if (!editing.value) {
    return;
  }
  saving.value = true;
  editError.value = "";
  try {
    await updateVacation(editing.value.id, {
      startDate: editStart.value,
      endDate: editEnd.value,
      reason: editReason.value.trim() || null,
    });
    toast.success("Request updated");
    editOpen.value = false;
    await load();
  } catch (err) {
    editError.value = apiErrorMessage(err);
  } finally {
    saving.value = false;
  }
}

function openCancel(request: Vacation): void {
  cancelTarget.value = request;
  cancelError.value = "";
  cancelOpen.value = true;
}

async function confirmCancel(): Promise<void> {
  if (!cancelTarget.value) {
    return;
  }
  cancelling.value = true;
  cancelError.value = "";
  try {
    await deleteVacation(cancelTarget.value.id);
    toast.success("Request cancelled");
    cancelOpen.value = false;
    await load();
  } catch (err) {
    cancelError.value = apiErrorMessage(err);
  } finally {
    cancelling.value = false;
  }
}

function openDetails(request: Vacation): void {
  selected.value = request;
  detailOpen.value = true;
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="grid gap-6">
    <div class="grid gap-3 sm:grid-cols-4">
      <Card>
        <CardHeader class="pb-2">
          <CardDescription>Allowance</CardDescription>
          <CardTitle class="text-2xl">{{ balance?.annualAllowanceDays ?? "—" }}</CardTitle>
        </CardHeader>
        <CardContent class="text-xs text-muted-foreground">Annual working days</CardContent>
      </Card>
      <Card>
        <CardHeader class="pb-2">
          <CardDescription>Approved</CardDescription>
          <CardTitle class="text-2xl">{{ balance?.usedDays ?? "—" }}</CardTitle>
        </CardHeader>
        <CardContent class="text-xs text-muted-foreground">Used working days</CardContent>
      </Card>
      <Card>
        <CardHeader class="pb-2">
          <CardDescription>Pending</CardDescription>
          <CardTitle class="text-2xl">{{ balance?.pendingDays ?? "—" }}</CardTitle>
        </CardHeader>
        <CardContent class="text-xs text-muted-foreground">Awaiting review</CardContent>
      </Card>
      <Card>
        <CardHeader class="pb-2">
          <CardDescription>Remaining</CardDescription>
          <CardTitle class="text-2xl" :class="balance && balance.remainingDays === 0 ? 'text-rose-700' : 'text-emerald-700'">
            {{ balance?.remainingDays ?? "—" }}
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xs text-muted-foreground">Available working days</CardContent>
      </Card>
    </div>

    <div class="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Create request</CardTitle>
          <CardDescription>Same-day vacation is allowed. Dates cannot be in the past or overlap another pending/approved request.</CardDescription>
        </CardHeader>
        <CardContent>
          <form class="grid gap-4" @submit.prevent="submitCreate">
            <div class="grid gap-2">
              <Label for="startDate">Start date</Label>
              <Input id="startDate" v-model="startDate" type="date" required />
            </div>
            <div class="grid gap-2">
              <Label for="endDate">End date</Label>
              <Input id="endDate" v-model="endDate" type="date" required />
            </div>
            <p class="text-sm text-muted-foreground">
              {{ formatDayCounts(createCalendarDays, createWorkingDays) }}
              <span class="text-foreground"> (Mon–Fri)</span>
            </p>
            <p v-if="remainingAfterCreate !== null && remainingAfterCreate < 0" class="text-sm text-rose-700">
              This request uses more working days than you have remaining.
            </p>
            <div class="grid gap-2">
              <Label for="reason">Reason <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea id="reason" v-model="reason" placeholder="Family trip, medical appointment..." />
            </div>
            <Alert v-if="formError" variant="destructive">
              <AlertTitle>Could not create request</AlertTitle>
              <AlertDescription>{{ formError }}</AlertDescription>
            </Alert>
            <Button type="submit" :disabled="creating">
              {{ creating ? "Submitting..." : "Submit request" }}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div class="grid gap-3">
        <div>
          <h1 class="text-2xl font-semibold tracking-tight">My requests</h1>
          <p class="text-sm text-muted-foreground">Edit or cancel only while a request is still pending.</p>
        </div>

        <Alert v-if="listError" variant="destructive">
          <AlertTitle>Could not load requests</AlertTitle>
          <AlertDescription>{{ listError }}</AlertDescription>
        </Alert>

        <p v-if="loading" class="text-sm text-muted-foreground">Loading requests...</p>
        <p v-else-if="requests.length === 0" class="text-sm text-muted-foreground">You have not submitted any vacation requests yet.</p>

        <Card v-for="request in requests" :key="request.id">
          <CardContent class="flex flex-col gap-4 py-4 sm:flex-row sm:items-start sm:justify-between">
            <button type="button" class="grid gap-1 text-left" @click="openDetails(request)">
              <div class="flex flex-wrap items-center gap-2">
                <p class="font-medium">{{ formatRange(request.startDate, request.endDate) }}</p>
                <StatusBadge :status="request.status" />
              </div>
              <p class="text-sm text-muted-foreground">
                {{ dayCounts(request) }}
                <span v-if="request.reason"> · {{ request.reason }}</span>
              </p>
              <p v-if="request.validatorComment" class="text-sm">
                Validator: {{ request.validatorComment }}
              </p>
            </button>
            <div class="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="request.status !== 'PENDING'"
                @click="openEdit(request)"
              >
                Edit
              </Button>
              <Button
                variant="destructive"
                size="sm"
                :disabled="request.status !== 'PENDING'"
                @click="openCancel(request)"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>

  <Dialog :open="editOpen" @update:open="editOpen = $event">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Edit request</DialogTitle>
        <DialogDescription>Only pending requests can be changed.</DialogDescription>
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="saveEdit">
        <div class="grid gap-2">
          <Label for="editStart">Start date</Label>
          <Input id="editStart" v-model="editStart" type="date" required />
        </div>
        <div class="grid gap-2">
          <Label for="editEnd">End date</Label>
          <Input id="editEnd" v-model="editEnd" type="date" required />
        </div>
        <p class="text-sm text-muted-foreground">
          {{ formatDayCounts(editCalendarDays, editWorkingDays) }}
          <span class="text-foreground"> (Mon–Fri)</span>
        </p>
        <div class="grid gap-2">
          <Label for="editReason">Reason</Label>
          <Textarea id="editReason" v-model="editReason" />
        </div>
        <Alert v-if="editError" variant="destructive">
          <AlertTitle>Could not save</AlertTitle>
          <AlertDescription>{{ editError }}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="outline" @click="editOpen = false">Close</Button>
          <Button type="submit" :disabled="saving">{{ saving ? "Saving..." : "Save changes" }}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>

  <Dialog :open="cancelOpen" @update:open="cancelOpen = $event">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Cancel request</DialogTitle>
        <DialogDescription>This permanently deletes the pending vacation request.</DialogDescription>
      </DialogHeader>
      <Alert v-if="cancelError" variant="destructive">
        <AlertTitle>Could not cancel</AlertTitle>
        <AlertDescription>{{ cancelError }}</AlertDescription>
      </Alert>
      <DialogFooter>
        <Button variant="outline" @click="cancelOpen = false">Keep request</Button>
        <Button variant="destructive" :disabled="cancelling" @click="confirmCancel">
          {{ cancelling ? "Cancelling..." : "Cancel request" }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <VacationDetailDialog
    :open="detailOpen"
    :vacation="selected"
    :can-review="false"
    @update:open="detailOpen = $event"
    @updated="load"
  />
</template>
