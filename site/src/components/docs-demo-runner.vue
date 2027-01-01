<script setup>
import { inject, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';

const props = defineProps({
  /** 示例源码（Vue SFC 文本） */
  code: { type: String, required: true },
  /** 示例语言标签 */
  language: { type: String, default: 'vue' },
});

const expanded = ref(false);

const error = ref('');

const demoComponent = shallowRef(null);

const copyLabel = ref('复制代码');

const copied = ref(false);

let copyTimer;

const uiAdapter = inject(UI_ADAPTER_KEY, null);

/** 文档示例为仓库内受信任源码，使用受控编译器生成预览组件 */
const compiledFunction = Function;

let compileTicket = 0;

/**
 * 把 import 说明符转成模块取值语句
 * @param {string} spec import 子句
 * @param {string} source 模块名
 * @returns {string} 绑定语句
 */
function bindImport(spec, source) {
  const clause = spec.trim();

  if (clause.startsWith('{')) {
    const names = clause
      .slice(1, -1)
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => {
        const [name, alias] = item.split(/\s+as\s+/);

        return alias ? `${name}: ${alias}` : name;
      });

    return `const { ${names.join(', ')} } = modules[${JSON.stringify(source)}];`;
  }

  if (clause.startsWith('* as ')) {
    return `const ${clause.slice(5).trim()} = modules[${JSON.stringify(source)}];`;
  }

  return `const ${clause} = modules[${JSON.stringify(source)}].default;`;
}

/**
 * 将编译器产出的 ES 模块代码转成可在 Function 中执行的脚本
 * @param {string} code 编译后的代码
 * @returns {string} 函数体
 */
function toEvaluable(code) {
  return String(code || '')
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();

      if (trimmed.startsWith('import ') && trimmed.includes(' from ')) {
        const fromIndex = trimmed.lastIndexOf(' from ');

        const spec = trimmed.slice('import '.length, fromIndex).trim();

        const source = trimmed
          .slice(fromIndex + ' from '.length)
          .replace(/;?\s*$/, '')
          .replace(/^['"]|['"]$/g, '');

        return bindImport(spec, source);
      }

      if (/^\s*export\s+\{[^}]+\};?\s*$/.test(line)) return '';

      return line.replace(/^\s*export\s+default\s+/, 'const __sfc_default = ');
    })
    .join('\n');
}

/**
 * 编译并挂载示例组件
 * @param {string} source SFC 源码
 */
async function compileDemo(source) {
  compileTicket += 1;

  const ticket = compileTicket;

  error.value = '';
  demoComponent.value = null;

  try {
    const [{ parse, compileScript }, vue, xtable, shared, vueI18n] =
      await Promise.all([
        import('vue/compiler-sfc'),
        import('vue'),
        import('@claritynexus/xtable'),
        import('@claritynexus/shared'),
        import('vue-i18n'),
      ]);

    const { descriptor, errors } = parse(source, { filename: 'DocsDemo.vue' });

    if (errors.length) throw errors[0];

    const compiled = compileScript(descriptor, {
      id: `docs-demo-${ticket}`,
      inlineTemplate: true,
    });

    const modules = {
      vue,
      'vue-i18n': vueI18n,
      '@claritynexus/xtable': xtable,
      '@claritynexus/shared': shared,
    };

    const component = compiledFunction(
      'modules',
      `${toEvaluable(compiled.content)}\nreturn __sfc_default;`,
    )(modules);

    if (ticket !== compileTicket) return;

    demoComponent.value = component;
  } catch (reason) {
    if (ticket !== compileTicket) return;

    error.value = reason?.message || '示例编译失败';
  }
}

/** 展开或收起源码 */
function toggleSource() {
  expanded.value = !expanded.value;
}

/** 复位复制按钮反馈 */
function resetCopyFeedback() {
  window.clearTimeout(copyTimer);
  copied.value = false;
  copyLabel.value = '复制代码';
}

/** 复制当前示例源码 */
async function copySource() {
  window.clearTimeout(copyTimer);

  try {
    if (!navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable');

    await navigator.clipboard.writeText(props.code);
    copied.value = true;
    copyLabel.value = '已复制';
  } catch {
    copied.value = false;
    copyLabel.value = '请手动复制';
  }

  copyTimer = window.setTimeout(resetCopyFeedback, 2500);
}

watch(
  () => props.code,
  (source) => {
    expanded.value = false;
    resetCopyFeedback();
    compileDemo(source);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  compileTicket += 1;
  window.clearTimeout(copyTimer);
});
</script>

<template>
  <div class="docs-demo">
    <div class="docs-demo-stage">
      <p
        v-if="error"
        class="docs-demo-error"
      >
        {{ error }}
      </p>
      <p
        v-else-if="!uiAdapter"
        class="docs-demo-error"
      >
        当前页面未注入 UI 适配器，无法预览表格。
      </p>
      <div
        v-else-if="demoComponent"
        class="docs-demo-view"
      >
        <component :is="demoComponent" />
      </div>
    </div>
    <div class="docs-demo-bar">
      <button
        class="docs-demo-toggle"
        type="button"
        :aria-expanded="expanded"
        @click="toggleSource"
      >
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M3 4.5h10M3 8h10M3 11.5h7" />
        </svg>
        {{ expanded ? '收起源码' : '查看源码' }}
        <svg
          class="docs-demo-chevron"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M4 6.2 8 10l4-3.8" />
        </svg>
      </button>
      <div class="docs-demo-actions">
        <button
          class="site-code-copy"
          type="button"
          :aria-label="copyLabel"
          :title="copyLabel"
          :data-copied="copied ? 'true' : undefined"
          @click="copySource"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <g class="docs-copy-icon">
              <rect
                x="8"
                y="8"
                width="12"
                height="12"
                rx="2"
              />
              <path d="M16 8V4H4v12h4" />
            </g>
            <path
              class="docs-copy-check"
              d="m5 12 4 4L19 6"
            />
          </svg>
        </button>
      </div>
    </div>
    <div
      v-if="expanded"
      class="docs-demo-source"
    >
      <div class="docs-code site-code-block">
        <span class="site-code-label">{{ language }}</span>
        <pre
          class="site-code-pre"
          tabindex="0"
          aria-label="示例源码"
        ><code>{{ code }}</code></pre>
      </div>
    </div>
  </div>
</template>
