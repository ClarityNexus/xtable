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
      <!--
        几何（光学居中后）：
        前表层 x=2.5 y=5.4 w=14.8 h=16
        表头底缝 y=9.55；正文横缝 y=15.45；竖缝 x=7.3 / 12.1；缝宽 0.55
        右下格挖空，另铺蓝色选中格，缝仍包住它
      -->
      <mask
        :id="maskId"
        maskUnits="userSpaceOnUse"
      >
        <rect
          x="2.5"
          y="5.4"
          width="14.8"
          height="16"
          rx="2.45"
          fill="#fff"
        />
        <!-- 表头底缝 -->
        <rect
          x="2.5"
          y="9.55"
          width="14.8"
          height="0.55"
          fill="#000"
        />
        <!-- 正文横缝 -->
        <rect
          x="2.5"
          y="15.45"
          width="14.8"
          height="0.55"
          fill="#000"
        />
        <!-- 正文竖缝 -->
        <rect
          x="7.3"
          y="10.1"
          width="0.55"
          height="11.3"
          fill="#000"
        />
        <rect
          x="12.1"
          y="10.1"
          width="0.55"
          height="11.3"
          fill="#000"
        />
        <!-- 挖空右下格，留给蓝色选中层 -->
        <rect
          x="12.65"
          y="16"
          width="4.65"
          height="5.4"
          fill="#000"
        />
      </mask>
    </defs>

    <!-- 叠片：相对前表层右上偏移 -->
    <rect
      class="site-mark-back"
      x="6.7"
      y="1.9"
      width="14.6"
      height="14.6"
      rx="2.45"
    />
    <rect
      class="site-mark-draw is-back"
      x="6.7"
      y="1.9"
      width="14.6"
      height="14.6"
      rx="2.45"
      pathLength="100"
    />
    <rect
      class="site-mark-glow is-back"
      x="6.7"
      y="1.9"
      width="14.6"
      height="14.6"
      rx="2.45"
      pathLength="100"
    />

    <!-- 实心表格（不含右下格） -->
    <rect
      class="site-mark-front"
      x="2.5"
      y="5.4"
      width="14.8"
      height="16"
      rx="2.45"
      :mask="`url(#${maskId})`"
    />
    <rect
      class="site-mark-draw is-front"
      x="2.5"
      y="5.4"
      width="14.8"
      height="16"
      rx="2.45"
      pathLength="100"
    />
    <path
      class="site-mark-draw is-grid"
      d="M2.5 9.825h14.8M2.5 15.725h14.8M7.575 10.1v11.3M12.375 10.1v11.3"
      pathLength="100"
    />
    <rect
      class="site-mark-glow is-front"
      x="2.5"
      y="5.4"
      width="14.8"
      height="16"
      rx="2.45"
      pathLength="100"
    />

    <!-- 表头强调短条：在表头带内水平居中 -->
    <rect
      class="site-mark-accent"
      data-mark-accent
      x="6.65"
      y="6.55"
      width="6.5"
      height="1.7"
      rx="0.8"
    />

    <!-- 右下选中格：贴合挖空槽，仅外下角跟随表体圆角 -->
    <path
      class="site-mark-cell"
      data-mark-accent
      data-mark-cell
      d="M12.65 16h4.65v2.95a2.45 2.45 0 0 1-2.45 2.45H12.65Z"
    />
  </svg>
</template>
