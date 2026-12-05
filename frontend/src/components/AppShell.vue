<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView, useRouter } from "vue-router";
import { CalendarDays, LogOut } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const router = useRouter();

function logout(): void {
  auth.logout();
  void router.push("/login");
}

const roleLabel = computed(() => (auth.user?.role === "VALIDATOR" ? "Validator" : "Requester"));
</script>

<template>
  <div class="min-h-screen bg-zinc-50">
    <header class="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div class="flex items-center gap-6">
          <RouterLink to="/" class="flex items-center gap-2 font-semibold tracking-tight">
            <span class="flex size-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <CalendarDays class="size-4" />
            </span>
            Vacation
          </RouterLink>
          <nav class="flex items-center gap-1 text-sm">
            <RouterLink
              v-if="auth.isRequester"
              to="/my-vacations"
              class="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              active-class="bg-muted text-foreground"
            >
              My Vacations
            </RouterLink>
            <RouterLink
              v-if="auth.isValidator"
              to="/validator"
              class="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              active-class="bg-muted text-foreground"
            >
              Manage Requests
            </RouterLink>
            <RouterLink
              to="/calendar"
              class="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              active-class="bg-muted text-foreground"
            >
              Team Calendar
            </RouterLink>
          </nav>
        </div>
        <div class="flex items-center gap-3">
          <div class="hidden text-right sm:block">
            <p class="text-sm font-medium leading-none">{{ auth.user?.name }}</p>
            <p class="mt-1 text-xs text-muted-foreground">{{ auth.user?.email }}</p>
          </div>
          <Badge variant="secondary">{{ roleLabel }}</Badge>
          <Button variant="outline" size="sm" @click="logout">
            <LogOut class="size-3.5" />
            Logout
          </Button>
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-6xl px-4 py-6">
      <RouterView />
    </main>
  </div>
</template>
