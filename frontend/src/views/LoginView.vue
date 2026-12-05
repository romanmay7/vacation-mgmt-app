<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { CalendarDays } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { apiErrorMessage } from "@/lib/errors";

const DEMO_USERS = [
  { label: "Alice", email: "alice@company.com", password: "Password123!" },
  { label: "Bob", email: "bob@company.com", password: "Password123!" },
  { label: "Charlie", email: "charlie@company.com", password: "Password123!" },
  { label: "Validator", email: "validator@company.com", password: "Password123!" },
] as const;

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const email = ref("");
const password = ref("");
const error = ref("");
const submitting = ref(false);

function fillDemo(user: (typeof DEMO_USERS)[number]): void {
  email.value = user.email;
  password.value = user.password;
  error.value = "";
}

async function submit(): Promise<void> {
  error.value = "";
  submitting.value = true;
  try {
    await auth.login(email.value, password.value);
    const redirect = typeof route.query.redirect === "string" ? route.query.redirect : auth.homePath;
    await router.replace(redirect === "/login" ? auth.homePath : redirect);
  } catch (err) {
    error.value = apiErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

async function loginAs(user: (typeof DEMO_USERS)[number]): Promise<void> {
  fillDemo(user);
  await submit();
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
          <CardTitle class="text-2xl">Sign in</CardTitle>
          <CardDescription>Use a demo account or your company email to manage vacations.</CardDescription>
        </div>
      </CardHeader>
      <CardContent class="grid gap-5">
        <div class="grid grid-cols-2 gap-2">
          <Button
            v-for="user in DEMO_USERS"
            :key="user.email"
            type="button"
            variant="outline"
            :disabled="submitting"
            @click="loginAs(user)"
          >
            {{ user.label }}
          </Button>
        </div>

        <form class="grid gap-4" @submit.prevent="submit">
          <div class="grid gap-2">
            <Label for="email">Email</Label>
            <Input id="email" v-model="email" type="email" autocomplete="username" required />
          </div>
          <div class="grid gap-2">
            <Label for="password">Password</Label>
            <Input id="password" v-model="password" type="password" autocomplete="current-password" required />
          </div>

          <Alert v-if="error" variant="destructive">
            <AlertTitle>Sign in failed</AlertTitle>
            <AlertDescription>{{ error }}</AlertDescription>
          </Alert>

          <Button type="submit" :disabled="submitting">
            {{ submitting ? "Signing in..." : "Sign in" }}
          </Button>
        </form>

        <p class="text-center text-sm text-muted-foreground">
          Don't have an account?
          <RouterLink to="/signup" class="font-medium text-foreground underline-offset-4 hover:underline">
            Sign up
          </RouterLink>
        </p>
      </CardContent>
    </Card>
  </div>
</template>
