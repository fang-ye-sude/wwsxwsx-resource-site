<script setup>
import { reactive, ref, watch } from 'vue'
import { api } from '../../lib/api'

const props = defineProps({
  userProfile: {
    type: Object,
    default: null,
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

const emit = defineEmits(['close', 'profile-updated'])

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

const profileForm = reactive({
  nickname: '',
  avatar_url: '',
})

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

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
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="member-card">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">用户中心</span>
      <h3>{{ userProfile?.nickname || '用户' }}的个人资料</h3>
      <p>在这里可以修改资料、密码，并查看自己的订单和已购内容。</p>

      <article class="member-panel member-panel--compact member-profile-panel">
        <div class="member-section-head">
          <span class="section-kicker">个人资料</span>
          <small>支持修改昵称和头像</small>
        </div>

        <div class="member-profile-grid">
          <div class="member-avatar-box">
            <div class="member-avatar-preview">
              <img v-if="profileForm.avatar_url" :src="profileForm.avatar_url" alt="avatar" />
              <span v-else>{{ (profileForm.nickname || userProfile?.username || 'U').charAt(0) }}</span>
            </div>
            <div class="member-avatar-actions">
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
                class="member-avatar-input"
                @change="handleAvatarFileChange"
              />
            </div>
          </div>

          <div class="member-form-box">
            <label class="member-form-field">
              <span>用户名</span>
              <input :value="userProfile?.username || '-'" type="text" disabled />
            </label>
            <label class="member-form-field">
              <span>昵称</span>
              <input v-model="profileForm.nickname" type="text" maxlength="40" placeholder="请输入昵称" />
            </label>
            <label class="member-form-field">
              <span>头像地址</span>
              <input v-model="profileForm.avatar_url" type="text" placeholder="可粘贴头像 URL，或使用上传按钮" />
            </label>
            <div class="member-form-actions">
              <button type="button" class="pill-btn" :disabled="profileSubmitting || avatarUploading" @click="handleSaveProfile">
                {{ profileSubmitting ? '保存中...' : '保存资料' }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="profileFeedback" class="member-feedback member-feedback--success">{{ profileFeedback }}</div>
        <div v-if="profileError" class="member-feedback member-feedback--error">{{ profileError }}</div>
      </article>

      <article class="member-panel member-panel--compact member-password-panel">
        <div class="member-section-head">
          <span class="section-kicker">修改密码</span>
          <small>修改后下次登录生效</small>
        </div>

        <div class="member-password-grid">
          <label class="member-form-field">
            <span>当前密码</span>
            <input v-model="passwordForm.currentPassword" type="password" autocomplete="current-password" placeholder="请输入当前密码" />
          </label>
          <label class="member-form-field">
            <span>新密码</span>
            <input v-model="passwordForm.newPassword" type="password" autocomplete="new-password" placeholder="至少 6 位" />
          </label>
          <label class="member-form-field">
            <span>确认新密码</span>
            <input v-model="passwordForm.confirmPassword" type="password" autocomplete="new-password" placeholder="请再次输入新密码" />
          </label>
        </div>

        <div class="member-form-actions">
          <button type="button" class="pill-btn" :disabled="passwordSubmitting" @click="handleChangePassword">
            {{ passwordSubmitting ? '提交中...' : '确认修改密码' }}
          </button>
        </div>

        <div v-if="passwordFeedback" class="member-feedback member-feedback--success">{{ passwordFeedback }}</div>
        <div v-if="passwordError" class="member-feedback member-feedback--error">{{ passwordError }}</div>
      </article>

      <article class="member-panel member-panel--compact">
        <div class="member-section-head">
          <span class="section-kicker">我的订单</span>
          <small>会员、文章、远程帮助订单都在这里</small>
        </div>
        <div v-if="orders.length" class="member-order-list">
          <div v-for="order in orders" :key="order.order_no" class="member-order">
            <div>
              <strong>{{ order.target_name || order.subject }}</strong>
              <span>{{ orderTypeLabel(order) }} · {{ orderChannelLabel(order) }} · {{ formatTime(order.created_at) }}</span>
              <small>{{ order.order_no }}</small>
              <small v-if="order.remote_help_request_status_label">
                远程帮助状态：{{ order.remote_help_request_status_label }}
              </small>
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
          <small>这里会显示你买过的文章</small>
        </div>
        <div v-if="purchasedArticles.length" class="member-mini-list">
          <div
            v-for="item in purchasedArticles"
            :key="item.slug"
            class="member-mini-list__item"
          >
            <strong>{{ item.title }}</strong>
            <span>{{ item.purchase_price_label || item.price_label }} · {{ formatTime(item.purchased_at) }}</span>
          </div>
        </div>
        <p v-else class="member-empty">暂未购买文章。</p>
      </article>
    </div>
  </div>
</template>
