<script setup>
import { ref, onErrorCaptured } from 'vue'

const hasError = ref(false)
const errorMessage = ref('')

onErrorCaptured((err) => {
  hasError.value = true
  errorMessage.value = err?.message || '未知错误'
  console.error('[ErrorBoundary]', err)
  return false
})

function retry() {
  hasError.value = false
  errorMessage.value = ''
}
</script>

<template>
  <div v-if="hasError" class="error-boundary">
    <div class="error-boundary__card">
      <h2>😵 出了点问题</h2>
      <p>页面加载时遇到了意外错误。</p>
      <p v-if="errorMessage" class="error-boundary__detail">{{ errorMessage }}</p>
      <button class="error-boundary__btn" @click="retry">重试</button>
    </div>
  </div>
  <slot v-else />
</template>

<style scoped>
.error-boundary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
  padding: 40px 20px;
}

.error-boundary__card {
  text-align: center;
  max-width: 400px;
  padding: 40px;
  background: #fff;
  border-radius: 16px;
  border: 1px solid #fecaca;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
}

.error-boundary__card h2 {
  font-size: 20px;
  color: #dc2626;
  margin-bottom: 8px;
}

.error-boundary__card p {
  color: #64748b;
  font-size: 14px;
  margin-bottom: 12px;
}

.error-boundary__detail {
  font-size: 12px !important;
  color: #94a3b8 !important;
  font-family: monospace;
  word-break: break-all;
}

.error-boundary__btn {
  margin-top: 12px;
  padding: 10px 28px;
  border-radius: 10px;
  border: none;
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
