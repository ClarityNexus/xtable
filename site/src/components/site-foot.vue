<script setup>
import { navigateSite, siteHref } from '../hooks/site-route';
import SiteMarkIcon from './site-mark-icon.vue';
import SiteWordmark from './site-wordmark.vue';
import SiteFootMark from './site-foot-mark.vue';

const GH_URL = 'https://github.com/ClarityNexus/xtable';

/**
 * 站内 #start 滚到接入区；当前页无接入区时回首页
 * @param {MouseEvent} event 点击事件
 */
function onFootClick(event) {
  const { target } = event;

  if (!(target instanceof Element)) return;

  const anchor = target.closest('a[href="#start"]');

  if (!(anchor instanceof HTMLAnchorElement)) return;

  event.preventDefault();

  const main = document.getElementById('main');

  const start = document.getElementById('start');

  if (!(main instanceof HTMLElement) || !(start instanceof HTMLElement)) {
    navigateSite('/');

    return;
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const margin =
    Number.parseFloat(getComputedStyle(start).scrollMarginTop) || 0;

  main.scrollTo({
    top:
      main.scrollTop +
      start.getBoundingClientRect().top -
      main.getBoundingClientRect().top -
      margin,
    behavior: reduce ? 'auto' : 'smooth',
  });
}

const columns = [
  {
    title: '能力',
    links: [
      { label: '虚拟滚动', href: siteHref('/demos/virtual') },
      { label: '树形数据', href: siteHref('/demos/tree') },
      { label: '分组', href: siteHref('/demos/group') },
      { label: '编辑与拖拽', href: siteHref('/demos/edit') },
      { label: '透视分析', href: siteHref('/demos/pivot') },
      { label: '数据导出', href: siteHref('/demos/export') },
      { label: '区域框选', href: siteHref('/demos/range') },
    ],
  },
  {
    title: '场景',
    links: [
      { label: '单据行', href: siteHref('/demos/doc-line') },
      { label: '主从明细', href: siteHref('/demos/master-detail') },
      { label: '异常看板', href: siteHref('/demos/exception-board') },
      { label: '全部示例', href: siteHref('/demos/data') },
    ],
  },
  {
    title: '开发者',
    links: [
      { label: '文档', href: siteHref('/docs/overview') },
      { label: '核心表格', href: siteHref('/docs/table') },
      { label: '共享能力', href: siteHref('/docs/shared') },
      { label: '许可与商业', href: siteHref('/docs/licensing') },
      { label: '专业插件', href: siteHref('/plugins') },
      { label: '透视插件', href: siteHref('/docs/pivot') },
    ],
  },
  {
    title: '资源',
    links: [
      { label: '快速接入', href: '#start' },
      { label: '制造场景', href: siteHref('/docs/manufacturing') },
      { label: '导出插件', href: siteHref('/docs/export') },
    ],
  },
];
</script>

<template>
  <footer
    class="site-foot"
    @click="onFootClick"
  >
    <div class="site-foot-page">
      <div class="site-foot-grid">
        <div class="site-foot-brand">
          <a
            class="site-foot-logo"
            :href="siteHref('/')"
            aria-label="XTable"
          >
            <span
              class="site-foot-logo-mark"
              aria-hidden="true"
            >
              <SiteMarkIcon />
            </span>
            <SiteWordmark />
          </a>
          <p class="site-foot-tagline">
            High-performance Vue 3 table runtime.
            把虚拟滚动、树形、分组与插件化分析嵌入你的产品。
          </p>
          <div class="site-foot-social">
            <a
              class="site-foot-social-btn"
              :href="GH_URL"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
            >
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"
                />
              </svg>
            </a>
          </div>
        </div>

        <nav
          class="site-foot-cols"
          aria-label="页脚导航"
        >
          <div
            v-for="column in columns"
            :key="column.title"
            class="site-foot-col"
          >
            <p class="site-foot-col-title">{{ column.title }}</p>
            <ul>
              <li
                v-for="link in column.links"
                :key="link.label"
              >
                <a
                  :href="link.href"
                  :target="link.external ? '_blank' : undefined"
                  :rel="link.external ? 'noopener noreferrer' : undefined"
                >
                  {{ link.label }}
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </div>

    <SiteFootMark />

    <div class="site-foot-page site-foot-bottom">
      <div class="site-foot-legal">
        <span>© {{ new Date().getFullYear() }} CLARITY. 保留所有权利。</span>
        <a :href="siteHref('/docs/overview#发行与许可')">发行说明</a>
        <a :href="siteHref('/docs/licensing')">许可</a>
      </div>
      <div class="site-foot-tools">
        <span class="site-foot-lang">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="8.25"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            />
            <path
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              d="M3.75 12h16.5M12 3.75c2.4 2.6 3.6 5.4 3.6 8.25S14.4 17.65 12 20.25C9.6 17.65 8.4 14.85 8.4 12S9.6 6.35 12 3.75z"
            />
          </svg>
          简体中文
        </span>
      </div>
    </div>
  </footer>
</template>
