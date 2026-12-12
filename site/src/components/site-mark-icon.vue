<script setup>
import { useId } from 'vue';

const maskId = `site-mark-grid-${useId()}`;
</script>

<template>
  <svg
    class="site-mark-svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <defs>
      <!-- 统一外轮廓，内部细缝分格；避免独立色块散架 -->
      <mask
        :id="maskId"
        maskUnits="userSpaceOnUse"
      >
        <rect
          x="1.9"
          y="4.9"
          width="14.8"
          height="16"
          rx="2.5"
          fill="#fff"
        />
        <!-- 表头底缝 -->
        <rect
          x="1.9"
          y="9.05"
          width="14.8"
          height="0.5"
          fill="#000"
        />
        <!-- 正文横缝 -->
        <rect
          x="1.9"
          y="14.95"
          width="14.8"
          height="0.5"
          fill="#000"
        />
        <!-- 正文竖缝 ×2 -->
        <rect
          x="6.7"
          y="9.55"
          width="0.5"
          height="11.35"
          fill="#000"
        />
        <rect
          x="11.5"
          y="9.55"
          width="0.5"
          height="11.35"
          fill="#000"
        />
      </mask>
    </defs>

    <!-- 叠片：原位置与纵深 -->
    <rect
      class="site-mark-back"
      x="6.1"
      y="1.4"
      width="14.6"
      height="14.6"
      rx="2.5"
    />

    <!-- 实心填色表格 -->
    <rect
      x="1.9"
      y="4.9"
      width="14.8"
      height="16"
      rx="2.5"
      :mask="`url(#${maskId})`"
    />

    <!-- 表头强调短条 -->
    <rect
      data-mark-accent
      x="6.05"
      y="6.05"
      width="6.5"
      height="1.65"
      rx="0.75"
    />

    <!-- 右下选中格：叠在网格上，略内收 -->
    <rect
      data-mark-accent
      data-mark-cell
      x="12.2"
      y="15.55"
      width="4.05"
      height="4.85"
      rx="0.55"
    />
  </svg>
</template>
