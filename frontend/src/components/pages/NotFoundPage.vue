<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="not-found">
    <div class="not-found__card">
      <div class="not-found__code">404</div>
      <h1 class="not-found__title">页面未找到</h1>
      <p class="not-found__desc">您访问的页面不存在或已被移除。</p>
      <div class="not-found__actions">
        <button class="not-found__btn not-found__btn--primary" @click="router.push('/')">
          返回首页
        </button>
        <button class="not-found__btn" @click="router.back()">返回上页</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 40px 20px;
}

.not-found__card {
  text-align: center;
  max-width: 480px;
}

.not-found__code {
  font-size: 120px;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(135deg, #6366f1, #a78bfa, #f472b6);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-bottom: 12px;
}

.not-found__title {
  font-size: 24px;
  color: #1e293b;
  margin-bottom: 8px;
}

.not-found__desc {
  font-size: 15px;
  color: #64748b;
  margin-bottom: 28px;
}

.not-found__actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}

.not-found__btn {
  padding: 10px 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #475569;
  cursor: pointer;
  transition: all 0.2s;
}

.not-found__btn:hover {
  background: #f1f5f9;
}

.not-found__btn--primary {
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  color: #fff;
  border: none;
}

.not-found__btn--primary:hover {
  opacity: 0.9;
}
</style>
