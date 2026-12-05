<script setup lang="ts">
import { reactive, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { CalendarDays } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { apiErrorMessage } from "@/lib/errors";
import { validateSignup, type SignupFieldErrors } from "@/lib/registration";

const auth = useAuthStore();
const router = useRouter();

const form = reactive({
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
});
const fieldErrors = ref<SignupFieldErrors>({});
const formError = ref("");
const submitting = ref(false);

async function submit(): Promise<void> {
  formError.value = "";
  fieldErrors.value = validateSignup(form);
  if (Object.keys(fieldErrors.value).length > 0) {
    return;
  }

  submitting.value = true;
  try {
    await auth.register(form.name, form.email, form.password);
    await router.replace("/my-vacations");
  } catch (err) {
    formError.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
    <Card class="w-full max-w-md shadow-sm">
      <CardHeader class="space-y-3">
        <div class="flex size-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
          <CalendarDays class="size-5" />
        </div>
        <div>
          <CardTitle class="text-2xl">Create an account</CardTitle>
          <CardDescription>Sign up as a requester to submit and track vacation requests.</CardDescription>
        </div>
      </CardHeader>
      <CardContent class="grid gap-5">
        <form class="grid gap-4" @submit.prevent="submit">
          <div class="grid gap-2">
            <Label for="name">Name</Label>
            <Input
              id="name"
              v-model="form.name"
              type="text"
              autocomplete="name"
              :aria-invalid="Boolean(fieldErrors.name)"
            />
            <p v-if="fieldErrors.name" class="text-sm text-rose-700">{{ fieldErrors.name }}</p>
          </div>
          <div class="grid gap-2">
            <Label for="email">Email</Label>
            <Input
              id="email"
              v-model="form.email"
              type="email"
              autocomplete="username"
              :aria-invalid="Boolean(fieldErrors.email)"
            />
            <p v-if="fieldErrors.email" class="text-sm text-rose-700">{{ fieldErrors.email }}</p>
          </div>
          <div class="grid gap-2">
            <Label for="password">Password</Label>
            <Input
              id="password"
              v-model="form.password"
              type="password"
              autocomplete="new-password"
              :aria-invalid="Boolean(fieldErrors.password)"
            />
            <p v-if="fieldErrors.password" class="text-sm text-rose-700">{{ fieldErrors.password }}</p>
            <p v-else class="text-xs text-muted-foreground">At least 8 characters, including a letter and a number.</p>
          </div>
          <div class="grid gap-2">
            <Label for="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              v-model="form.confirmPassword"
              type="password"
              autocomplete="new-password"
              :aria-invalid="Boolean(fieldErrors.confirmPassword)"
            />
            <p v-if="fieldErrors.confirmPassword" class="text-sm text-rose-700">{{ fieldErrors.confirmPassword }}</p>
          </div>

          <Alert v-if="formError" variant="destructive">
            <AlertTitle>Could not create account</AlertTitle>
            <AlertDescription>{{ formError }}</AlertDescription>
          </Alert>

          <Button type="submit" :disabled="submitting">
            {{ submitting ? "Creating account..." : "Sign up" }}
          </Button>
        </form>

        <p class="text-center text-sm text-muted-foreground">
          Already have an account?
          <RouterLink to="/login" class="font-medium text-foreground underline-offset-4 hover:underline">
            Sign in
          </RouterLink>
        </p>
      </CardContent>
    </Card>
  </div>
</template>
