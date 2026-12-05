import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import { router } from "./router";
import { setUnauthorizedHandler } from "./api/client";
import { useAuthStore } from "./stores/auth";
import "./style.css";
import "vue-sonner/style.css";

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);

const auth = useAuthStore();
auth.hydrate();

setUnauthorizedHandler(() => {
  auth.logout();
  if (router.currentRoute.value.path !== "/login") {
    void router.replace("/login");
  }
});

app.use(router);
app.mount("#app");
