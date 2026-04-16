import { createRouter, createWebHistory } from "vue-router";
import LookupView from "../views/LookupView.vue";
import LibraryView from "../views/LibraryView.vue";
import EntryDetailView from "../views/EntryDetailView.vue";
import StudyView from "../views/StudyView.vue";
import SettingsView from "../views/SettingsView.vue";

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: "/lookup" },
    { path: "/lookup", name: "lookup", component: LookupView },
    { path: "/library", name: "library", component: LibraryView },
    { path: "/entry/:id", name: "entry", component: EntryDetailView, props: true },
    { path: "/study", name: "study", component: StudyView },
    { path: "/settings", name: "settings", component: SettingsView },
  ],
});
