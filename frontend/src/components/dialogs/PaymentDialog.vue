<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import QRCode from 'qrcode'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    default: '支付订单',
  },
  description: {
    type: String,
    default: '',
  },
  order: {
    type: Object,
    default: null,
  },
  selectedChannel: {
    type: String,
    default: '',
  },
  creating: {
    type: Boolean,
    default: false,
  },
  polling: {
    type: Boolean,
    default: false,
  },
  errorMessage: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'choose-channel', 'refresh-status'])

const qrCodeDataUrl = ref('')
const nowTime = ref(Date.now())
let countdownTimer = null

watch(
  () => props.order?.payment?.qr_code_url || '',
  async (value) => {
    if (!value) {
      qrCodeDataUrl.value = ''
      return
    }

    try {
      qrCodeDataUrl.value = await QRCode.toDataURL(value, {
        width: 240,
        margin: 1,
      })
    } catch (error) {
      qrCodeDataUrl.value = ''
    }
  },
  { immediate: true },
)

const isPaid = computed(() => props.order?.status === 'paid')
const isExpired = computed(() => props.order?.status === 'expired')

const statusText = computed(() => {
  if (isPaid.value) return '已支付'
  if (isExpired.value) return '已过期'
  if (props.order?.status === 'pending') return '待支付'
  return props.order?.status || '待创建'
})

const statusClass = computed(() => {
  if (isPaid.value) return 'payment-status payment-status--success'
  if (isExpired.value) return 'payment-status payment-status--danger'
  return 'payment-status'
})

const orderAmountLabel = computed(() => props.order?.amount_label || '')
const alipayUrl = computed(() => props.order?.payment?.payment_url || '')
const expiresAtTime = computed(() => {
  if (!props.order?.expired_at) return 0
  const date = new Date(props.order.expired_at)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
})
const remainingSeconds = computed(() => {
  if (!expiresAtTime.value || isPaid.value || isExpired.value) return 0
  return Math.max(Math.floor((expiresAtTime.value - nowTime.value) / 1000), 0)
})
const remainingText = computed(() => {
  const total = remainingSeconds.value
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

function formatTime(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      nowTime.value = Date.now()
      if (countdownTimer) {
        window.clearInterval(countdownTimer)
      }
      countdownTimer = window.setInterval(() => {
        nowTime.value = Date.now()
      }, 1000)
      return
    }

    if (countdownTimer) {
      window.clearInterval(countdownTimer)
      countdownTimer = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (countdownTimer) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
})
</script>

<template>
  <div v-if="visible" class="auth-backdrop" @click.self="emit('close')">
    <div class="payment-card">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">支付中心</span>
      <h3>{{ title }}</h3>
      <p>{{ description }}</p>

      <div v-if="errorMessage" class="payment-error">
        {{ errorMessage }}
      </div>

      <div class="payment-channel-grid">
        <button
          type="button"
          class="payment-channel"
          :class="{ 'payment-channel--active': selectedChannel === 'wechat' }"
          :disabled="creating"
          @click="emit('choose-channel', 'wechat')"
        >
          <strong>微信支付</strong>
          <span>使用微信扫码完成支付</span>
        </button>

        <button
          type="button"
          class="payment-channel"
          :class="{ 'payment-channel--active': selectedChannel === 'alipay' }"
          :disabled="creating"
          @click="emit('choose-channel', 'alipay')"
        >
          <strong>支付宝</strong>
          <span>打开支付宝收银台完成付款</span>
        </button>
      </div>

      <div v-if="creating" class="payment-state">
        正在创建支付订单，请稍候...
      </div>

      <template v-else-if="order">
        <div class="payment-summary">
          <div>
            <span class="payment-summary__label">订单号</span>
            <strong>{{ order.order_no }}</strong>
          </div>
          <div>
            <span class="payment-summary__label">金额</span>
            <strong>{{ orderAmountLabel }}</strong>
          </div>
          <div>
            <span class="payment-summary__label">状态</span>
            <strong :class="statusClass">{{ statusText }}</strong>
          </div>
        </div>

        <div v-if="isPaid" class="payment-result payment-result--success">
          支付已完成，权益已自动发放。
        </div>

        <div v-else-if="isExpired" class="payment-result payment-result--danger">
          当前订单已过期，请重新选择支付方式创建新订单。
        </div>

        <div v-else-if="selectedChannel === 'wechat'" class="payment-panel">
          <div v-if="qrCodeDataUrl" class="payment-qr">
            <img :src="qrCodeDataUrl" alt="微信支付二维码" />
          </div>
          <p class="payment-tip">请使用微信扫一扫完成支付，支付成功后页面会自动更新。</p>
        </div>

        <div v-else-if="selectedChannel === 'alipay'" class="payment-panel">
          <a
            v-if="alipayUrl"
            class="pill-btn"
            :href="alipayUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            打开支付宝收银台
          </a>
          <p class="payment-tip">付款完成后请保留此窗口，系统会自动轮询支付结果。</p>
        </div>

        <div class="payment-meta">
          <span v-if="order.subject">{{ order.subject }}</span>
          <span v-if="order.status === 'pending' && remainingSeconds > 0">剩余支付时间 {{ remainingText }}</span>
          <span v-if="order.expired_at">有效期至 {{ formatTime(order.expired_at) }}</span>
          <span v-if="order.paid_at">支付时间 {{ formatTime(order.paid_at) }}</span>
        </div>

        <div class="payment-actions">
          <button
            type="button"
            class="pill-btn pill-btn--ghost pill-btn--dark-text"
            :disabled="polling"
            @click="emit('refresh-status')"
          >
            {{ polling ? '查询中...' : '刷新支付状态' }}
          </button>
          <button type="button" class="pill-btn" @click="emit('close')">
            {{ isPaid ? '完成' : '关闭' }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.payment-card {
  width: min(640px, calc(100vw - 32px));
  background: #fff;
  border-radius: 28px;
  padding: 28px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 28px 60px rgba(15, 23, 42, 0.16);
  position: relative;
}

.payment-card h3 {
  margin: 10px 0 8px;
  font-size: 28px;
  color: #0f172a;
}

.payment-card > p {
  margin: 0;
  color: #334155;
  line-height: 1.7;
}

.payment-error {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 18px;
  background: rgba(239, 68, 68, 0.1);
  color: #b91c1c;
  font-size: 14px;
}

.payment-channel-grid {
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.payment-channel {
  padding: 18px;
  border-radius: 22px;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: #fff;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.payment-channel:hover:not(:disabled) {
  border-color: rgba(37, 99, 235, 0.35);
  transform: translateY(-1px);
}

.payment-channel--active {
  border-color: rgba(37, 99, 235, 0.45);
  background: rgba(37, 99, 235, 0.05);
}

.payment-channel strong {
  display: block;
  color: #0f172a;
  font-size: 16px;
  margin-bottom: 6px;
}

.payment-channel span {
  color: #475569;
  font-size: 13px;
}

.payment-state {
  margin-top: 22px;
  padding: 16px 18px;
  border-radius: 18px;
  background: #f1f5f9;
  color: #334155;
}

.payment-summary {
  margin-top: 22px;
  padding: 18px;
  border-radius: 22px;
  background: #f1f5f9;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.payment-summary__label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: #64748b;
}

.payment-summary strong {
  font-size: 15px;
  color: #0f172a;
  word-break: break-all;
}

.payment-status {
  color: #b45309;
}

.payment-status--success {
  color: #15803d;
}

.payment-status--danger {
  color: #b91c1c;
}

.payment-result {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 18px;
  font-size: 14px;
}

.payment-result--success {
  background: rgba(34, 197, 94, 0.1);
  color: #166534;
}

.payment-result--danger {
  background: rgba(239, 68, 68, 0.1);
  color: #b91c1c;
}

.payment-panel {
  margin-top: 20px;
  padding: 22px;
  border-radius: 24px;
  background: linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 0.92));
  border: 1px solid rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.payment-qr {
  width: 240px;
  height: 240px;
  background: #fff;
  border-radius: 24px;
  padding: 16px;
  border: 1px solid rgba(15, 23, 42, 0.08);
}

.payment-qr img {
  width: 100%;
  height: 100%;
  display: block;
}

.payment-tip {
  margin: 0;
  color: #334155;
  text-align: center;
  line-height: 1.7;
}

.payment-meta {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  color: #64748b;
  font-size: 13px;
}

.payment-actions {
  margin-top: 22px;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.payment-card :deep(.section-kicker) {
  color: #64748b;
}

.payment-card :deep(.auth-close) {
  color: #94a3b8;
}

.payment-page-tip {
  color: #0f172a;
  font-size: 13px;
  text-align: center;
}

@media (max-width: 640px) {
  .payment-card {
    padding: 22px 18px;
    border-radius: 24px;
  }

  .payment-channel-grid,
  .payment-summary {
    grid-template-columns: 1fr;
  }

  .payment-actions {
    flex-direction: column-reverse;
  }
}
</style>
