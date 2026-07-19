<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../../lib/api'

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

const emit = defineEmits(['profile-updated', 'activate-membership', 'open-recommended-article', 'open-login'])

const profileForm = reactive({
  nickname: '',
  avatar_url: '',
})

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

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

const avatarInputRef = ref(null)
const profileSubmitting = ref(false)
const avatarUploading = ref(false)
const passwordSubmitting = ref(false)
const profileFeedback = ref('')
const profileError = ref('')
const passwordFeedback = ref('')
const passwordError = ref('')

watch(
  () => props.userProfile,
  (profile) => {
    profileForm.nickname = String(profile?.nickname || '')
    profileForm.avatar_url = String(profile?.avatar_url || '')
  },
  { immediate: true, deep: true },
)

const userInitial = computed(() => (profileForm.nickname || props.userProfile?.username || 'U').charAt(0))
const memberBadgeText = computed(() => props.currentMembership?.badge_text || '免费')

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
  return `user-center-order__status user-center-order__status--${order.status || 'unknown'}`
}

function triggerAvatarUpload() {
  avatarInputRef.value?.click()
}

function clearProfileFeedback() {
  profileFeedback.value = ''
  profileError.value = ''
}

function clearPasswordFeedback() {
  passwordFeedback.value = ''
  passwordError.value = ''
}

function resetPasswordForm() {
  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
}

async function handleAvatarFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file) return

  clearProfileFeedback()

  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml']
  if (!allowedTypes.includes(file.type)) {
    profileError.value = '仅支持 JPG/PNG/GIF/WEBP/SVG 图片'
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    profileError.value = '头像文件不能超过 5MB'
    return
  }

  avatarUploading.value = true
  try {
    const data = await api.uploadUserAvatar(file)
    const nextAvatarUrl = String(data?.url || data?.profile?.avatar_url || '').trim()
    if (nextAvatarUrl) {
      profileForm.avatar_url = nextAvatarUrl
    }
    if (data?.profile) {
      emit('profile-updated', data.profile)
    }
    profileFeedback.value = '头像上传成功'
  } catch (error) {
    profileError.value = error.message || '头像上传失败'
  } finally {
    avatarUploading.value = false
  }
}

function setDefaultAvatarAndSave() {
  profileForm.avatar_url = ''
  handleSaveProfile()
}

async function handleSaveProfile() {
  if (profileSubmitting.value) return

  clearProfileFeedback()
  const nickname = String(profileForm.nickname || '').trim()
  if (!nickname) {
    profileError.value = '昵称不能为空'
    return
  }

  profileSubmitting.value = true
  try {
    const profile = await api.updateUserProfile({
      nickname,
      avatar_url: String(profileForm.avatar_url || '').trim(),
    })
    emit('profile-updated', profile)
    profileFeedback.value = '资料保存成功'
  } catch (error) {
    profileError.value = error.message || '资料保存失败'
  } finally {
    profileSubmitting.value = false
  }
}

async function handleChangePassword() {
  if (passwordSubmitting.value) return

  clearPasswordFeedback()
  const currentPassword = String(passwordForm.currentPassword || '')
  const newPassword = String(passwordForm.newPassword || '')
  const confirmPassword = String(passwordForm.confirmPassword || '')

  if (!currentPassword || !newPassword || !confirmPassword) {
    passwordError.value = '请完整填写密码信息'
    return
  }

  if (newPassword.length < 6) {
    passwordError.value = '新密码至少 6 位'
    return
  }

  if (newPassword !== confirmPassword) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }

  passwordSubmitting.value = true
  try {
    await api.updateUserPassword({
      current_password: currentPassword,
      new_password: newPassword,
    })
    resetPasswordForm()
    passwordFeedback.value = '密码修改成功'
  } catch (error) {
    passwordError.value = error.message || '密码修改失败'
  } finally {
    passwordSubmitting.value = false
  }
}
</script>

<template>
  <section class="user-center-page">
    <div class="page-wrap user-center-shell">
      <div v-if="!userProfile" class="user-center-empty">
        <span class="section-kicker">用户中心</span>
        <h2>请先登录后再查看你的资料与订单</h2>
        <button type="button" class="pill-btn" @click="emit('open-login')">立即登录</button>
      </div>

      <template v-else>
        <section class="user-center-hero">
          <div class="user-center-hero__avatar">
            <img v-if="profileForm.avatar_url" :src="profileForm.avatar_url" :alt="profileForm.nickname || 'avatar'" />
            <span v-else>{{ userInitial }}</span>
          </div>
          <div class="user-center-hero__content">
            <span class="section-kicker">用户中心</span>
            <h1>{{ profileForm.nickname || userProfile.username }}</h1>
            <p>在这里统一查看资料、会员权益、订单记录和已购内容。</p>
            <div class="user-center-hero__meta">
              <span>{{ userProfile.username }}</span>
              <span>{{ memberBadgeText }}</span>
              <span>{{ currentMembership.plan_name || '免费用户' }}</span>
            </div>
          </div>
        </section>

        <div class="user-center-grid">
          <section class="user-center-panel">
            <div class="user-center-panel__head">
              <strong>个人资料</strong>
              <span>支持修改昵称和头像</span>
            </div>

            <div class="user-center-profile">
              <div class="user-center-profile__left">
                <div class="user-center-profile__preview">
                  <img v-if="profileForm.avatar_url" :src="profileForm.avatar_url" alt="avatar" />
                  <span v-else>{{ userInitial }}</span>
                </div>
                <div class="user-center-profile__actions">
                  <button type="button" class="pill-btn" :disabled="avatarUploading" @click="triggerAvatarUpload">
                    {{ avatarUploading ? '上传中...' : '上传头像' }}
                  </button>
                  <button type="button" class="pill-btn pill-btn--ghost" :disabled="profileSubmitting" @click="setDefaultAvatarAndSave">
                    恢复默认
                  </button>
                  <input
                    ref="avatarInputRef"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                    class="user-center-file-input"
                    @change="handleAvatarFileChange"
                  />
                </div>
              </div>

              <div class="user-center-profile__form">
                <label class="user-center-field">
                  <span>用户名</span>
                  <input :value="userProfile.username" type="text" disabled />
                </label>
                <label class="user-center-field">
                  <span>昵称</span>
                  <input v-model="profileForm.nickname" type="text" maxlength="40" placeholder="请输入昵称" />
                </label>
                <label class="user-center-field">
                  <span>头像地址</span>
                  <input v-model="profileForm.avatar_url" type="text" placeholder="可粘贴头像 URL 或使用上传按钮" />
                </label>
                <div class="user-center-profile__submit">
                  <button type="button" class="pill-btn" :disabled="profileSubmitting || avatarUploading" @click="handleSaveProfile">
                    {{ profileSubmitting ? '保存中...' : '保存资料' }}
                  </button>
                </div>
              </div>
            </div>

            <div v-if="profileFeedback" class="user-center-feedback user-center-feedback--success">{{ profileFeedback }}</div>
            <div v-if="profileError" class="user-center-feedback user-center-feedback--error">{{ profileError }}</div>
          </section>

          <section class="user-center-panel">
            <div class="user-center-panel__head">
              <strong>密码安全</strong>
              <span>修改后下次登录生效</span>
            </div>

            <div class="user-center-password-grid">
              <label class="user-center-field">
                <span>当前密码</span>
                <input v-model="passwordForm.currentPassword" type="password" autocomplete="current-password" placeholder="请输入当前密码" />
              </label>
              <label class="user-center-field">
                <span>新密码</span>
                <input v-model="passwordForm.newPassword" type="password" autocomplete="new-password" placeholder="至少 6 位" />
              </label>
              <label class="user-center-field">
                <span>确认新密码</span>
                <input v-model="passwordForm.confirmPassword" type="password" autocomplete="new-password" placeholder="请再次输入新密码" />
              </label>
            </div>

            <div class="user-center-profile__submit">
              <button type="button" class="pill-btn" :disabled="passwordSubmitting" @click="handleChangePassword">
                {{ passwordSubmitting ? '提交中...' : '确认修改密码' }}
              </button>
            </div>

            <div v-if="passwordFeedback" class="user-center-feedback user-center-feedback--success">{{ passwordFeedback }}</div>
            <div v-if="passwordError" class="user-center-feedback user-center-feedback--error">{{ passwordError }}</div>
          </section>
        </div>

        <section class="user-center-panel">
          <div class="user-center-panel__head">
            <strong>会员权益</strong>
            <span>{{ currentMembership.summary }}</span>
          </div>

          <div v-if="memberLoading" class="user-center-loading">正在同步会员信息...</div>
          <template v-else>
            <div class="user-center-membership">
              <div class="user-center-membership__status">
                <strong>{{ currentMembership.plan_name }}</strong>
                <span>每日免费外链 {{ currentMembership.daily_external_link_limit || 0 }} 次</span>
              </div>
              <div class="user-center-membership__features">
                <span v-for="feature in currentMembership.features || []" :key="feature">{{ feature }}</span>
              </div>
            </div>

            <div class="user-center-plan-grid">
              <article
                v-for="plan in memberPlans"
                :key="plan.id"
                class="user-center-plan"
                :class="{ 'user-center-plan--active': currentMembership.plan_id === plan.id }"
              >
                <span class="user-center-plan__badge">{{ plan.badge }}</span>
                <strong>{{ plan.name }}</strong>
                <p>{{ plan.description }}</p>
                <b>{{ plan.price_label }}</b>
                <button
                  type="button"
                  class="pill-btn"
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
          </template>
        </section>

        <div class="user-center-grid user-center-grid--wide">
          <section class="user-center-panel">
            <div class="user-center-panel__head">
              <strong>我的订单</strong>
              <span>会员、文章、远程帮助订单都在这里</span>
            </div>

            <div v-if="orders.length" class="user-center-order-list">
              <article v-for="order in orders" :key="order.order_no" class="user-center-order">
                <div class="user-center-order__main">
                  <strong>{{ order.target_name || order.subject }}</strong>
                  <span>{{ orderTypeLabel(order) }} · {{ orderChannelLabel(order) }} · {{ formatTime(order.created_at) }}</span>
                  <small>{{ order.order_no }}</small>
                  <small v-if="order.remote_help_request_status_label">远程帮助状态：{{ order.remote_help_request_status_label }}</small>
                </div>
                <div class="user-center-order__side">
                  <b>{{ order.amount_label }}</b>
                  <em :class="orderStatusClass(order)">{{ orderStatusLabel(order) }}</em>
                </div>
              </article>
            </div>
            <p v-else class="user-center-empty-text">暂无订单记录。</p>
          </section>

          <section class="user-center-panel">
            <div class="user-center-panel__head">
              <strong>已购买文章</strong>
              <span>可快速找回自己购买过的内容</span>
            </div>

            <div v-if="purchasedArticles.length" class="user-center-purchase-list">
              <button
                v-for="item in purchasedArticles"
                :key="item.slug"
                type="button"
                class="user-center-purchase-item"
                @click="emit('open-recommended-article', item.slug)"
              >
                <strong>{{ item.title }}</strong>
                <span>{{ item.purchase_price_label || item.price_label }} · {{ formatTime(item.purchased_at) }}</span>
              </button>
            </div>
            <p v-else class="user-center-empty-text">暂未购买文章。</p>
          </section>
        </div>

        <section class="user-center-panel">
          <div class="user-center-panel__head">
            <strong>会员推荐</strong>
            <span>已整理好的站内精选内容</span>
          </div>

          <div class="user-center-purchase-list">
            <button
              v-for="item in premiumArticles"
              :key="item.slug"
              type="button"
              class="user-center-purchase-item"
              @click="emit('open-recommended-article', item.slug)"
            >
              <strong>{{ item.title }}</strong>
              <span>{{ item.price_label }}</span>
            </button>
          </div>

          <div v-if="memberHighlights.length" class="user-center-membership__features" style="margin-top: 18px;">
            <span v-for="item in memberHighlights" :key="item">{{ item }}</span>
          </div>
        </section>
      </template>
    </div>
  </section>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Fira+Sans:wght@300;400;500;600;700&display=swap');

.user-center-page {
  min-height: calc(100vh - 120px);
  padding: 24px 0 56px;
  background:
    radial-gradient(circle at top left, rgba(124, 58, 237, 0.18), transparent 24rem),
    linear-gradient(180deg, #faf5ff 0%, #f5f3ff 40%, #f8fafc 100%);
  font-family: 'Fira Sans', sans-serif;
}

.user-center-shell {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.user-center-empty,
.user-center-hero,
.user-center-panel {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(124, 58, 237, 0.12);
  border-radius: 24px;
  box-shadow: 0 18px 44px rgba(76, 29, 149, 0.08);
}

.user-center-empty {
  padding: 40px;
  text-align: center;
}

.user-center-empty h2 {
  margin: 10px 0 20px;
  color: #4c1d95;
  font-size: 30px;
}

.user-center-hero {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  padding: 28px;
  position: relative;
  overflow: hidden;
}

.user-center-hero::after {
  content: '';
  position: absolute;
  inset: auto -80px -80px auto;
  width: 220px;
  height: 220px;
  background: linear-gradient(135deg, rgba(124, 58, 237, 0.14), rgba(34, 197, 94, 0.14));
  border-radius: 50%;
}

.user-center-hero__avatar {
  width: 110px;
  height: 110px;
  border-radius: 28px;
  overflow: hidden;
  background: linear-gradient(135deg, #7c3aed, #22c55e);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 42px;
  font-weight: 700;
  position: relative;
  z-index: 1;
}

.user-center-hero__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-center-hero__content {
  position: relative;
  z-index: 1;
}

.user-center-hero__content h1 {
  margin: 10px 0 8px;
  color: #4c1d95;
  font-size: clamp(30px, 4vw, 42px);
  line-height: 1.05;
}

.user-center-hero__content p {
  margin: 0;
  color: #6d28d9;
  line-height: 1.7;
}

.user-center-hero__meta {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 16px;
}

.user-center-hero__meta span,
.user-center-membership__features span,
.user-center-plan__badge {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(124, 58, 237, 0.1);
  color: #5b21b6;
  font-size: 13px;
  font-weight: 500;
}

.user-center-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.user-center-grid--wide {
  align-items: start;
}

.user-center-panel {
  padding: 24px;
}

.user-center-panel__head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.user-center-panel__head strong {
  color: #4c1d95;
  font-size: 20px;
}

.user-center-panel__head span {
  color: #7c3aed;
  font-size: 13px;
  line-height: 1.6;
}

.user-center-profile {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 20px;
}

.user-center-profile__preview {
  width: 120px;
  height: 120px;
  border-radius: 24px;
  overflow: hidden;
  background: linear-gradient(135deg, #7c3aed, #22c55e);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 42px;
  font-weight: 700;
}

.user-center-profile__preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-center-profile__left,
.user-center-profile__form,
.user-center-password-grid,
.user-center-plan-grid,
.user-center-order-list,
.user-center-purchase-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.user-center-profile__actions,
.user-center-profile__submit {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.user-center-field {
  display: grid;
  gap: 8px;
}

.user-center-field span {
  color: #6d28d9;
  font-size: 13px;
  font-weight: 500;
}

.user-center-field input {
  width: 100%;
  min-height: 46px;
  padding: 0 14px;
  border-radius: 14px;
  border: 1px solid rgba(124, 58, 237, 0.15);
  background: rgba(255, 255, 255, 0.96);
  color: #4c1d95;
  font: inherit;
}

.user-center-field input:focus {
  outline: none;
  border-color: rgba(124, 58, 237, 0.45);
  box-shadow: 0 0 0 4px rgba(124, 58, 237, 0.1);
}

.user-center-field input:disabled {
  background: #f8fafc;
  color: #94a3b8;
}

.user-center-file-input {
  display: none;
}

.user-center-feedback {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.6;
}

.user-center-feedback--success {
  background: rgba(34, 197, 94, 0.1);
  color: #166534;
}

.user-center-feedback--error {
  background: rgba(239, 68, 68, 0.1);
  color: #b91c1c;
}

.user-center-loading,
.user-center-empty-text {
  color: #7c3aed;
  font-size: 14px;
}

.user-center-membership__status strong {
  display: block;
  color: #4c1d95;
  font-size: 18px;
}

.user-center-membership__status span {
  display: block;
  margin-top: 6px;
  color: #7c3aed;
}

.user-center-membership__features {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.user-center-plan-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-top: 18px;
}

.user-center-plan {
  padding: 18px;
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(245,243,255,0.92));
  border: 1px solid rgba(124, 58, 237, 0.12);
}

.user-center-plan--active {
  border-color: rgba(34, 197, 94, 0.32);
  box-shadow: inset 0 0 0 1px rgba(34, 197, 94, 0.22);
}

.user-center-plan strong {
  display: block;
  margin-top: 12px;
  color: #4c1d95;
  font-size: 18px;
}

.user-center-plan p {
  margin: 10px 0;
  min-height: 66px;
  color: #6d28d9;
  font-size: 14px;
  line-height: 1.7;
}

.user-center-plan b {
  display: block;
  margin-bottom: 14px;
  color: #22c55e;
  font-size: 20px;
}

.user-center-order {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  padding: 16px 18px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(124, 58, 237, 0.1);
}

.user-center-order__main strong,
.user-center-order__main span,
.user-center-order__main small {
  display: block;
}

.user-center-order__main strong {
  color: #4c1d95;
  font-size: 15px;
}

.user-center-order__main span,
.user-center-order__main small {
  margin-top: 6px;
  color: #6d28d9;
  font-size: 13px;
  line-height: 1.6;
}

.user-center-order__side {
  text-align: right;
  white-space: nowrap;
}

.user-center-order__side b,
.user-center-order__side em {
  display: block;
}

.user-center-order__side b {
  color: #22c55e;
  font-size: 16px;
  margin-bottom: 8px;
}

.user-center-order__status {
  font-style: normal;
  font-size: 13px;
}

.user-center-order__status--paid {
  color: #15803d;
}

.user-center-order__status--pending {
  color: #b45309;
}

.user-center-order__status--expired,
.user-center-order__status--closed {
  color: #b91c1c;
}

.user-center-purchase-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.user-center-purchase-item {
  text-align: left;
  padding: 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(124, 58, 237, 0.1);
}

.user-center-purchase-item strong,
.user-center-purchase-item span {
  display: block;
}

.user-center-purchase-item strong {
  color: #4c1d95;
  font-size: 14px;
  line-height: 1.7;
}

.user-center-purchase-item span {
  margin-top: 8px;
  color: #6d28d9;
  font-size: 13px;
}

.section-kicker {
  color: #7c3aed;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 700;
}

@media (max-width: 1024px) {
  .user-center-grid,
  .user-center-grid--wide,
  .user-center-plan-grid,
  .user-center-purchase-list {
    grid-template-columns: 1fr;
  }

  .user-center-profile {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .user-center-hero,
  .user-center-order,
  .user-center-panel__head {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .user-center-order__side {
    text-align: left;
  }
}
</style>
