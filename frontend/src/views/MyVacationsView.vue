<script setup lang="ts">
import { onMounted, ref } from "vue";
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
import { createVacation, deleteVacation, listMine, updateVacation } from "@/api/vacations";
import { apiErrorMessage } from "@/lib/errors";
import { formatRange, inclusiveDays, todayYmd } from "@/lib/dates";
import type { Vacation } from "@/types/api";

const requests = ref<Vacation[]>([]);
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

async function load(): Promise<void> {
  loading.value = true;
  listError.value = "";
  try {
    requests.value = await listMine();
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

onMounted(() => {
  void load();
});
</script>

<template>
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
          <div class="grid gap-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="font-medium">{{ formatRange(request.startDate, request.endDate) }}</p>
              <StatusBadge :status="request.status" />
            </div>
            <p class="text-sm text-muted-foreground">
              {{ inclusiveDays(request.startDate, request.endDate) }}
              {{ inclusiveDays(request.startDate, request.endDate) === 1 ? "day" : "days" }}
              <span v-if="request.reason"> · {{ request.reason }}</span>
            </p>
            <p v-if="request.validatorComment" class="text-sm">
              Validator: {{ request.validatorComment }}
            </p>
          </div>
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
</template>
