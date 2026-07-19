<script setup>
const props = defineProps({
  userProfile: {
    type: Object,
    default: null,
  },
  currentMembership: {
    type: Object,
    default: () => ({}),
  },
  memberLoading: {
    type: Boolean,
    default: false,
  },
  memberHighlights: {
    type: Array,
    default: () => [],
  },
  memberPlans: {
    type: Array,
    default: () => [],
  },
  memberSubmittingPlanId: {
    type: String,
    default: '',
  },
  premiumArticles: {
    type: Array,
    default: () => [],
  },
  orders: {
    type: Array,
    default: () => [],
  },
  purchasedArticles: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['close', 'activate-membership', 'open-recommended-article'])

const orderTypeMap = {
  membership: '会员开通',
  article_external: '文章购买',
  remote_help: '远程帮助',
}

const orderStatusMap = {
  pending: '待支付',
  paid: '已支付',
  expired: '已过期',
  closed: '已关闭',
}

const channelMap = {
  wechat: '微信',
  alipay: '支付宝',
}

function formatTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function orderTypeLabel(order) {
  return orderTypeMap[order.order_type] || '订单'
}

function orderStatusLabel(order) {
  return orderStatusMap[order.status] || order.status || '-'
}

function orderChannelLabel(order) {
  return channelMap[order.payment_channel] || order.payment_channel || '-'
}

function orderStatusClass(order) {
  return `member-order__status member-order__status--${order.status || 'unknown'}`
}
</script>

<template>
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="member-card">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">会员中心</span>
      <h3>{{ userProfile?.nickname || '用户' }}的会员权益</h3>
      <p>{{ currentMembership.summary }}</p>

      <div v-if="memberLoading" class="member-state">正在同步会员信息...</div>

      <template v-else>
        <div class="member-status">
          <div class="member-status__badge">{{ currentMembership.badge_text }}</div>
          <div>
            <strong>{{ currentMembership.plan_name }}</strong>
            <p>
              {{
                currentMembership.is_member
                  ? `当前权益：${currentMembership.price_label}，每日可免费查看 ${currentMembership.daily_external_link_limit || 0} 次文章外链。`
                  : '当前为免费用户，可先浏览公开内容并随时升级会员。'
              }}
            </p>
          </div>
        </div>

        <div class="member-columns">
          <article class="member-panel">
            <span class="section-kicker">当前权益</span>
            <ul class="guide-list">
              <li v-for="feature in currentMembership.features" :key="feature">{{ feature }}</li>
            </ul>
          </article>

          <article class="member-panel">
            <span class="section-kicker">服务亮点</span>
            <ul class="guide-list">
              <li v-for="highlight in memberHighlights" :key="highlight">{{ highlight }}</li>
            </ul>
          </article>
        </div>

        <div class="member-plans">
          <article
            v-for="plan in memberPlans"
            :key="plan.id"
            class="plan-card"
            :class="{
              'plan-card--recommended': plan.recommended,
              'plan-card--active': currentMembership.plan_id === plan.id,
            }"
          >
            <div class="plan-card__top">
              <span class="plan-card__badge">{{ plan.badge }}</span>
              <strong>{{ plan.name }}</strong>
              <p>{{ plan.description }}</p>
            </div>
            <div class="plan-card__price" v-safe-html="plan.price_label"></div>
            <div class="plan-card__quota">每日免费外链：{{ plan.daily_external_link_limit || 0 }} 次</div>
            <ul class="plan-card__features">
              <li v-for="feature in plan.features" :key="feature">{{ feature }}</li>
            </ul>
            <button
              type="button"
              class="pill-btn plan-card__action"
              :disabled="Boolean(memberSubmittingPlanId) || currentMembership.plan_id === plan.id"
              @click="emit('activate-membership', plan)"
            >
              {{
                currentMembership.plan_id === plan.id
                  ? '当前套餐'
                  : memberSubmittingPlanId === plan.id
                    ? '开通中...'
                    : `开通${plan.name}`
              }}
            </button>
          </article>
        </div>

        <article class="member-panel member-panel--compact">
          <div class="member-section-head">
            <span class="section-kicker">订单中心</span>
            <small>最近 {{ props.orders.length }} 笔订单</small>
          </div>
          <div v-if="orders.length" class="member-order-list">
            <div v-for="order in orders" :key="order.order_no" class="member-order">
              <div>
                <strong>{{ order.target_name || order.subject }}</strong>
                <span>{{ orderTypeLabel(order) }} · {{ orderChannelLabel(order) }} · {{ formatTime(order.created_at) }}</span>
                <small>{{ order.order_no }}</small>
              </div>
              <div class="member-order__side">
                <b>{{ order.amount_label }}</b>
                <em :class="orderStatusClass(order)">{{ orderStatusLabel(order) }}</em>
              </div>
            </div>
          </div>
          <p v-else class="member-empty">暂无订单记录。</p>
        </article>

        <article class="member-panel member-panel--compact">
          <div class="member-section-head">
            <span class="section-kicker">已购买文章</span>
            <small>可在这里快速找回已购买内容</small>
          </div>
          <div v-if="purchasedArticles.length" class="member-mini-list">
            <button
              v-for="item in purchasedArticles"
              :key="item.slug"
              type="button"
              class="member-mini-list__item"
              @click="emit('open-recommended-article', item.slug)"
            >
              <strong>{{ item.title }}</strong>
              <span>{{ item.purchase_price_label || item.price_label }} · {{ formatTime(item.purchased_at) }}</span>
            </button>
          </div>
          <p v-else class="member-empty">暂未购买文章。</p>
        </article>

      </template>
    </div>
  </div>
</template>

<style scoped>
.member-card {
  background: #fff;
  color: #0f172a;
}

.member-card :deep(h3) {
  color: #0f172a;
}

.member-card :deep(p) {
  color: #334155;
}

.member-card :deep(.section-kicker) {
  color: #64748b;
}

.member-card :deep(.auth-close) {
  color: #94a3b8;
}

.member-card :deep(.member-status) {
  background: #f8fafc;
  color: #0f172a;
}

.member-card :deep(.member-status strong) {
  color: #0f172a;
}

.member-card :deep(.member-state) {
  background: #f1f5f9;
  color: #334155;
}

.member-card :deep(.member-panel) {
  background: #fff;
}

.member-card :deep(.guide-list li) {
  color: #334155;
}

.member-card :deep(.plan-card) {
  background: #f8fafc;
  border-color: #e2e8f0;
}

.member-card :deep(.plan-card__badge) {
  background: #e2e8f0;
  color: #475569;
}

.member-card :deep(.plan-card__price) {
  color: #0f172a;
}

.member-card :deep(.plan-card__quota) {
  color: #64748b;
}

.member-card :deep(.plan-card__features li) {
  color: #334155;
}

.member-card :deep(.plan-card--recommended) {
  border-color: rgba(37, 99, 235, 0.3);
  background: rgba(37, 99, 235, 0.03);
}
</style>
