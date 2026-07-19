<script setup>
defineProps({
  count: { type: Number, default: 3 },
  imageHeight: { type: String, default: '160px' },
})
</script>

<template>
  <div class="skeleton-grid">
    <div v-for="i in count" :key="i" class="skeleton-card">
      <div class="skeleton skeleton-image" :style="{ height: imageHeight }"></div>
      <div class="skeleton skeleton-title"></div>
      <div class="skeleton skeleton-text"></div>
      <div class="skeleton skeleton-text skeleton-text-short"></div>
    </div>
  </div>
</template>

<style scoped>
.skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
  padding: 16px 0;
}

.skeleton-card {
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  border: 1px solid #e8e0f0;
}

.skeleton {
  background: linear-gradient(90deg, #e8e0f0 25%, #f3eef8 50%, #e8e0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
  border-radius: 8px;
}

.skeleton-image {
  margin-bottom: 12px;
}

.skeleton-title {
  height: 20px;
  width: 70%;
  margin-bottom: 8px;
}

.skeleton-text {
  height: 14px;
  width: 90%;
  margin-bottom: 6px;
}

.skeleton-text-short {
  width: 45%;
}

@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

@media (max-width: 640px) {
  .skeleton-grid {
    grid-template-columns: 1fr;
  }
}
</style>
