<script setup lang="ts">
import { RouterLink, RouterView } from "vue-router";
import { useEntriesStore } from "../stores/entriesStore";
import { useSettingsStore } from "../stores/settingsStore";

const entries = useEntriesStore();
const settings = useSettingsStore();

if (entries.items.length === 0 && !entries.loading) {
  entries.load().catch(() => undefined);
}
if (!settings.settings && !settings.loading) {
  settings.load().catch(() => undefined);
}
</script>

<template>
  <div class="shell">
    <main class="main">
      <RouterView />
    </main>
    <nav class="bottom-nav" aria-label="Primary">
      <RouterLink class="nav-item" to="/lookup" active-class="nav-item-active">Lookup</RouterLink>
      <RouterLink class="nav-item" to="/library" active-class="nav-item-active">Library</RouterLink>
      <RouterLink class="nav-item" to="/study" active-class="nav-item-active">Study</RouterLink>
      <RouterLink class="nav-item" to="/settings" active-class="nav-item-active">Settings</RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding: 1rem;
  padding-bottom: calc(var(--nav-h) + var(--safe-bottom) + 1rem);
  max-width: 860px;
  width: 100%;
  margin: 0 auto;
}

.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(var(--nav-h) + var(--safe-bottom));
  padding-bottom: var(--safe-bottom);
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.25rem;
  border-top: 1px solid var(--border);
  background: rgba(15, 23, 42, 0.92);
  backdrop-filter: blur(10px);
}

.nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  color: var(--muted);
  min-height: 44px;
}

.nav-item-active {
  color: var(--text);
  font-weight: 700;
}
</style>
