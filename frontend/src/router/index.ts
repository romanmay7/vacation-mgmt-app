import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import AppShell from "@/components/AppShell.vue";
import LoginView from "@/views/LoginView.vue";
import SignupView from "@/views/SignupView.vue";
import MyVacationsView from "@/views/MyVacationsView.vue";
import ValidatorView from "@/views/ValidatorView.vue";
import CalendarView from "@/views/CalendarView.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginView,
      meta: { public: true },
    },
    {
      path: "/signup",
      name: "signup",
      component: SignupView,
      meta: { public: true },
    },
    {
      path: "/",
      component: AppShell,
      children: [
        {
          path: "",
          name: "home",
          redirect: "/my-vacations",
        },
        {
          path: "my-vacations",
          name: "my-vacations",
          component: MyVacationsView,
          meta: { role: "REQUESTER" },
        },
        {
          path: "validator",
          name: "validator",
          component: ValidatorView,
          meta: { role: "VALIDATOR" },
        },
        {
          path: "calendar",
          name: "calendar",
          component: CalendarView,
        },
      ],
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: "/",
    },
  ],
});

router.beforeEach((to) => {
  const auth = useAuthStore();

  if (!auth.isAuthenticated) {
    return to.meta.public ? true : { path: "/login", query: { redirect: to.fullPath } };
  }

  if (to.path === "/login" || to.path === "/signup") {
    return auth.homePath;
  }

  if (to.path === "/") {
    return auth.homePath;
  }

  if (to.meta.role && auth.user?.role !== to.meta.role) {
    return auth.homePath;
  }

  return true;
});
