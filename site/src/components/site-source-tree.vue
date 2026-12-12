<script setup>
import { computed } from 'vue';

const props = defineProps({
  files: { type: Array, required: true },
  selected: { type: String, default: '' },
  prefix: { type: String, default: '/src/' },
});

const emit = defineEmits(['select']);

const entries = computed(() => {
  const nodes = new Map();

  for (const file of props.files) {
    const suffix = file.path.slice(props.prefix.length);

    const name = suffix.split('/')[0];

    const directory = suffix.includes('/');

    nodes.set(name, {
      name,
      directory,
      path: directory ? `${props.prefix}${name}/` : file.path,
    });
  }

  return [...nodes.values()].sort(
    (a, b) =>
      Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name),
  );
});
</script>

<template>
  <ul class="site-source-tree">
    <li
      v-for="entry in entries"
      :key="entry.path"
    >
      <template v-if="entry.directory">
        <details open>
          <summary :title="entry.path">
            <span>{{ entry.name }}</span>
          </summary>
          <SiteSourceTree
            :files="files.filter((file) => file.path.startsWith(entry.path))"
            :prefix="entry.path"
            :selected="selected"
            @select="emit('select', $event)"
          />
        </details>
      </template>
      <template v-else>
        <button
          type="button"
          :aria-current="selected === entry.path ? 'page' : undefined"
          :title="entry.path.replace('/src/', '')"
          @click="emit('select', entry.path)"
        >
          {{ entry.name }}
        </button>
      </template>
    </li>
  </ul>
</template>

<style scoped>
.site-source-tree {
  padding: 0;
  margin: 0;
  list-style: none;
}

.site-source-tree .site-source-tree {
  padding-left: 14px;
  margin-left: 8px;
  border-left: 1px solid var(--site-line);
}

summary,
button {
  min-height: 32px;
  padding: 6px 8px;
  font: inherit;
  font-size: 12px;
  color: var(--site-ink);
  cursor: pointer;
  border-radius: var(--site-radius-sm);
}

summary span {
  padding-left: 4px;
}

button {
  width: 100%;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: 0;
}

button:hover,
summary:hover,
button[aria-current] {
  color: var(--site-accent);
  background: var(--site-surface-hover);
}

button:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--site-accent);
  outline-offset: -2px;
}

@media (width <= 700px) {
  summary,
  button {
    min-height: 40px;
  }
}
</style>
