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
      <!-- 与截图同构：圆角外框 + 表头缝 + 正文 2×3 -->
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
        <!-- 表头底缝：略细，22px 下仍连成一体 -->
        <rect
          x="1.9"
          y="9.2"
          width="14.8"
          height="0.55"
          fill="#000"
        />
        <!-- 正文横缝 -->
        <rect
          x="1.9"
          y="14.9"
          width="14.8"
          height="0.55"
          fill="#000"
        />
        <!-- 正文竖缝 ×2 -->
        <rect
          x="6.68"
          y="9.75"
          width="0.55"
          height="11.15"
          fill="#000"
        />
        <rect
          x="11.38"
          y="9.75"
          width="0.55"
          height="11.15"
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
    <!-- 实心填充表格 -->
    <rect
      x="1.9"
      y="4.9"
      width="14.8"
      height="16"
      rx="2.5"
      :mask="`url(#${maskId})`"
    />
    <!-- 表头强调条：对齐截图蓝短线 -->
    <rect
      data-mark-accent
      x="6.55"
      y="6.35"
      width="5.5"
      height="1.35"
      rx="0.65"
    />
  </svg>
</template>
