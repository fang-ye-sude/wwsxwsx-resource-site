<script setup>
import { Close } from '@element-plus/icons-vue'

const props = defineProps({
  contactText: { type: String, default: '扫描此二维码联系客服' },
  qrCodeUrl: { type: String, default: '' },
  techText: { type: String, default: '如果出现技术问题请联系此客服' },
  techQrCodeUrl: { type: String, default: '' },
})

const emit = defineEmits(['close'])
</script>

<template>
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="auth-card cs-dialog">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">
        <el-icon><Close /></el-icon>
      </button>
      <span class="section-kicker">客服中心</span>
      <h3>联系客服</h3>

      <div class="cs-columns">
        <div class="cs-column">
          <p style="margin-bottom: 12px; color: var(--text-secondary); font-size: 13px;">{{ contactText }}</p>
          <div v-if="qrCodeUrl" class="cs-qr-wrapper">
            <img :src="qrCodeUrl" alt="客服二维码" class="cs-qr-image" />
          </div>
          <div v-else class="cs-qr-placeholder">
            <span class="helper-text">暂未配置</span>
          </div>
        </div>

        <div v-if="techQrCodeUrl" class="cs-column cs-column--tech">
          <p style="margin-bottom: 12px; color: var(--text-secondary); font-size: 13px;">{{ techText }}</p>
          <div class="cs-qr-wrapper">
            <img :src="techQrCodeUrl" alt="技术支持二维码" class="cs-qr-image" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cs-dialog {
  width: min(640px, 95vw);
  text-align: center;
}
.cs-columns {
  display: flex;
  gap: 24px;
  justify-content: center;
  margin-top: 16px;
}
.cs-column {
  flex: 1;
  max-width: 280px;
}
.cs-column--tech {
  border-left: 1px solid var(--border-light);
  padding-left: 24px;
}
.cs-qr-wrapper {
  display: flex;
  justify-content: center;
}
.cs-qr-image {
  max-width: 220px;
  width: 100%;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}
.cs-qr-placeholder {
  padding: 40px 20px;
  background: var(--bg-secondary);
  border-radius: var(--radius-md);
  border: 2px dashed var(--border-medium);
}
</style>
