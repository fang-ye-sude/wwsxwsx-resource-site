<script setup>
const props = defineProps({
  authMode: {
    type: String,
    default: 'login',
  },
  authForm: {
    type: Object,
    required: true,
  },
  authSubmitting: {
    type: Boolean,
    default: false,
  },
  authError: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'submit', 'update:authMode', 'update-field'])

function updateField(field, event) {
  emit('update-field', { field, value: event.target.value })
}
</script>

<template>
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="auth-card">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">{{ authMode === 'login' ? '用户登录' : '用户注册' }}</span>
      <h3>{{ authMode === 'login' ? '欢迎回来' : '创建你的用户账号' }}</h3>
      <p>
        {{
          authMode === 'login'
            ? '登录后可以同步收藏、评论、订单记录与会员权益。'
            : '注册后即可使用站内功能、接收通知并解锁后续服务。'
        }}
      </p>

      <div class="auth-switch">
        <button
          type="button"
          class="auth-switch__item"
          :class="{ 'auth-switch__item--active': authMode === 'login' }"
          @click="emit('update:authMode', 'login')"
        >
          登录
        </button>
        <button
          type="button"
          class="auth-switch__item"
          :class="{ 'auth-switch__item--active': authMode === 'register' }"
          @click="emit('update:authMode', 'register')"
        >
          注册
        </button>
      </div>

      <div v-if="authError" class="auth-error">
        {{ authError }}
      </div>

      <div class="auth-fields">
        <label class="auth-field">
          <span>用户名</span>
          <input
            :value="props.authForm.username"
            type="text"
            placeholder="2-20位字母、数字、中文或下划线"
            @input="updateField('username', $event)"
          />
        </label>

        <label v-if="authMode === 'register'" class="auth-field">
          <span>昵称</span>
          <input
            :value="props.authForm.nickname"
            type="text"
            placeholder="输入你想展示的昵称"
            @input="updateField('nickname', $event)"
          />
        </label>

        <label class="auth-field">
          <span>密码</span>
          <input
            :value="props.authForm.password"
            type="password"
            placeholder="请输入密码"
            @input="updateField('password', $event)"
          />
        </label>

        <label v-if="authMode === 'register'" class="auth-field">
          <span>确认密码</span>
          <input
            :value="props.authForm.confirmPassword"
            type="password"
            placeholder="再次输入密码"
            @input="updateField('confirmPassword', $event)"
          />
        </label>
      </div>

      <div class="auth-actions">
        <button type="button" class="pill-btn pill-btn--ghost pill-btn--dark-text" @click="emit('close')">
          取消
        </button>
        <button type="button" class="pill-btn" :disabled="authSubmitting" @click="emit('submit')">
          {{ authSubmitting ? '提交中...' : authMode === 'login' ? '立即登录' : '注册并登录' }}
        </button>
      </div>
    </div>
  </div>
</template>
