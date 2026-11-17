<script setup></script>

<template>
  <div class="control-btn-group">
    <slot />
  </div>
</template>

<style scoped>
.control-btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  margin-bottom: 2px;
}

.control-btn-group :deep(.md-button + .md-button),
.control-btn-group :deep(.el-button + .el-button) {
  margin-left: 0;
}

.control-btn-group :deep(.md-button),
.control-btn-group :deep(.el-button) {
  margin: 0;
}
</style>
