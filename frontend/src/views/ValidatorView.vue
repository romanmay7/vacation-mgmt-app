<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StatusBadge from "@/components/StatusBadge.vue";
import { approveVacation, listAll, rejectVacation } from "@/api/vacations";
import { apiErrorMessage } from "@/lib/errors";
import { formatRange, inclusiveDays } from "@/lib/dates";
import type { Vacation, VacationStatus, VacationUserSummary } from "@/types/api";

const statusFilter = ref("ALL");
const employeeFilter = ref("ALL");
const page = ref(1);
const limit = 8;
const total = ref(0);
const totalPages = ref(0);
const items = ref<Vacation[]>([]);
const employees = ref<VacationUserSummary[]>([]);
const loading = ref(false);
const error = ref("");

const rejectOpen = ref(false);
const rejectTarget = ref<Vacation | null>(null);
const rejectComment = ref("");
const rejectError = ref("");
const submitting = ref(false);

const pageLabel = computed(() => {
  if (totalPages.value === 0) {
    return "Page 0 of 0";
  }
  return `Page ${page.value} of ${totalPages.value}`;
});

function uniqueEmployees(rows: Vacation[]): VacationUserSummary[] {
  const map = new Map<string, VacationUserSummary>();
  for (const row of rows) {
    map.set(row.user.id, row.user);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function loadEmployees(): Promise<void> {
  const result = await listAll({ page: 1, limit: 100 });
  employees.value = uniqueEmployees(result.items);
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = "";
  try {
    const result = await listAll({
      status: statusFilter.value === "ALL" ? undefined : (statusFilter.value as VacationStatus),
      userId: employeeFilter.value === "ALL" ? undefined : employeeFilter.value,
      page: page.value,
      limit,
    });
    items.value = result.items;
    total.value = result.total;
    totalPages.value = result.totalPages;
    if (result.page !== page.value) {
      page.value = result.page;
    }
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    loading.value = false;
  }
}

watch([statusFilter, employeeFilter], () => {
  page.value = 1;
  void load();
});

async function approve(request: Vacation): Promise<void> {
  submitting.value = true;
  error.value = "";
  try {
    await approveVacation(request.id);
    toast.success(`Approved ${request.user.name}`);
    await load();
    await loadEmployees();
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

function openReject(request: Vacation): void {
  rejectTarget.value = request;
  rejectComment.value = "";
  rejectError.value = "";
  rejectOpen.value = true;
}

async function confirmReject(): Promise<void> {
  if (!rejectTarget.value) {
    return;
  }
  if (!rejectComment.value.trim()) {
    rejectError.value = "A comment is required to reject a request";
    return;
  }
  submitting.value = true;
  rejectError.value = "";
  try {
    await rejectVacation(rejectTarget.value.id, rejectComment.value.trim());
    toast.success(`Rejected ${rejectTarget.value.user.name}`);
    rejectOpen.value = false;
    await load();
    await loadEmployees();
  } catch (err) {
    rejectError.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

function previousPage(): void {
  if (page.value > 1) {
    page.value -= 1;
    void load();
  }
}

function nextPage(): void {
  if (page.value < totalPages.value) {
    page.value += 1;
    void load();
  }
}

onMounted(async () => {
  await loadEmployees();
  await load();
});
</script>

<template>
  <div class="grid gap-5">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">Manage requests</h1>
      <p class="text-sm text-muted-foreground">Filter, paginate, and approve or reject pending vacation.</p>
    </div>

    <div class="flex flex-wrap items-end gap-4 rounded-xl border bg-white p-4">
      <div class="grid gap-2">
        <Label>Status</Label>
        <Select v-model="statusFilter">
          <SelectTrigger class="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="grid gap-2">
        <Label>Employee</Label>
        <Select v-model="employeeFilter">
          <SelectTrigger class="w-56">
            <SelectValue placeholder="Employee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All employees</SelectItem>
            <SelectItem v-for="employee in employees" :key="employee.id" :value="employee.id">
              {{ employee.name }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <Button variant="outline" size="sm" :disabled="page <= 1 || loading" @click="previousPage">Previous</Button>
        <span class="min-w-28 text-center text-sm text-muted-foreground">{{ pageLabel }}</span>
        <Button variant="outline" size="sm" :disabled="page >= totalPages || loading" @click="nextPage">Next</Button>
      </div>
    </div>

    <Alert v-if="error" variant="destructive">
      <AlertTitle>Something went wrong</AlertTitle>
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <div class="overflow-hidden rounded-xl border bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>Days</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead class="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="loading">
            <TableCell colspan="6" class="text-muted-foreground">Loading requests...</TableCell>
          </TableRow>
          <TableRow v-else-if="items.length === 0">
            <TableCell colspan="6" class="text-muted-foreground">No requests match these filters.</TableCell>
          </TableRow>
          <TableRow v-for="request in items" :key="request.id">
            <TableCell class="font-medium">{{ request.user.name }}</TableCell>
            <TableCell>{{ formatRange(request.startDate, request.endDate) }}</TableCell>
            <TableCell>{{ inclusiveDays(request.startDate, request.endDate) }}</TableCell>
            <TableCell><StatusBadge :status="request.status" /></TableCell>
            <TableCell class="max-w-56 truncate">{{ request.reason || "—" }}</TableCell>
            <TableCell class="text-right">
              <div class="flex justify-end gap-2">
                <Button
                  size="sm"
                  :disabled="request.status !== 'PENDING' || submitting"
                  @click="approve(request)"
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  :disabled="request.status !== 'PENDING' || submitting"
                  @click="openReject(request)"
                >
                  Reject
                </Button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
    <p class="text-sm text-muted-foreground">{{ total }} total request{{ total === 1 ? "" : "s" }}</p>
  </div>

  <Dialog :open="rejectOpen" @update:open="rejectOpen = $event">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Reject request</DialogTitle>
        <DialogDescription>
          {{ rejectTarget ? `${rejectTarget.user.name} · ${formatRange(rejectTarget.startDate, rejectTarget.endDate)}` : "" }}
        </DialogDescription>
      </DialogHeader>
      <div class="grid gap-2">
        <Label for="reject-comment">Comment</Label>
        <Textarea id="reject-comment" v-model="rejectComment" placeholder="Explain why this request is rejected" />
      </div>
      <Alert v-if="rejectError" variant="destructive">
        <AlertTitle>Cannot reject</AlertTitle>
        <AlertDescription>{{ rejectError }}</AlertDescription>
      </Alert>
      <DialogFooter>
        <Button variant="outline" @click="rejectOpen = false">Close</Button>
        <Button variant="destructive" :disabled="submitting" @click="confirmReject">Reject</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
