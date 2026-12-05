import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { loginRequest } from "@/api/auth";
import { TOKEN_KEY, USER_KEY } from "@/api/client";
import type { PublicUser } from "@/types/api";

export const useAuthStore = defineStore("auth", () => {
  const token = ref<string | null>(null);
  const user = ref<PublicUser | null>(null);

  const isAuthenticated = computed(() => Boolean(token.value && user.value));
  const isValidator = computed(() => user.value?.role === "VALIDATOR");
  const isRequester = computed(() => user.value?.role === "REQUESTER");
  const homePath = computed(() => (isValidator.value ? "/validator" : "/my-vacations"));

  function persist(): void {
    if (token.value && user.value) {
      localStorage.setItem(TOKEN_KEY, token.value);
      localStorage.setItem(USER_KEY, JSON.stringify(user.value));
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }

  function hydrate(): void {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = localStorage.getItem(USER_KEY);
    if (!storedToken || !storedUser) {
      token.value = null;
      user.value = null;
      return;
    }
    try {
      token.value = storedToken;
      user.value = JSON.parse(storedUser) as PublicUser;
    } catch {
      logout();
    }
  }

  async function login(email: string, password: string): Promise<void> {
    const result = await loginRequest(email, password);
    token.value = result.token;
    user.value = result.user;
    persist();
  }

  function logout(): void {
    token.value = null;
    user.value = null;
    persist();
  }

  return {
    token,
    user,
    isAuthenticated,
    isValidator,
    isRequester,
    homePath,
    hydrate,
    login,
    logout,
  };
});
