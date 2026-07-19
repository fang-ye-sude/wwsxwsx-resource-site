<script setup>
import { reactive, watch } from 'vue'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  submitting: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'submit'])

const form = reactive({
  name: '',
  description: '',
  icon: '',
})

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return
    form.name = ''
    form.description = ''
    form.icon = ''
  },
)

function handleSubmit() {
  if (!form.name.trim()) return

  emit('submit', {
    name: form.name.trim(),
    description: form.description.trim(),
    icon: form.icon.trim(),
  })
}
</script>

<template>
  <div v-if="visible" class="auth-backdrop" @click.self="emit('close')">
    <div class="auth-card forum-category-dialog">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">创建论坛</span>
      <h3>新建你的兴趣论坛</h3>
      <p>比如创建“数码论坛”“摄影论坛”或“智能创作”，创建后大家就能在对应版块中集中讨论。</p>

      <div class="forum-category-warning">
        请确保版块名称和说明合法合规，不得用于发布违法违规、侵权或恶意引流内容；若违规使用，平台将依法处理。
      </div>

      <div class="auth-fields">
        <label class="auth-field">
          <span>论坛名称</span>
          <input v-model="form.name" type="text" maxlength="24" placeholder="例如：数码论坛" />
        </label>

        <label class="auth-field">
          <span>论坛图标文案</span>
          <input v-model="form.icon" type="text" maxlength="4" placeholder="例如：数 / 智 / 影" />
        </label>

        <label class="auth-field">
          <span>论坛简介</span>
          <textarea
            v-model="form.description"
            rows="4"
            maxlength="120"
            placeholder="简单描述这个论坛适合讨论什么内容"
          />
        </label>
      </div>

      <div class="auth-actions">
        <button type="button" class="pill-btn pill-btn--ghost pill-btn--dark-text" @click="emit('close')">
          取消
        </button>
        <button
          type="button"
          class="pill-btn"
          :disabled="submitting || !form.name.trim()"
          @click="handleSubmit"
        >
          {{ submitting ? '创建中...' : '创建论坛' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.forum-category-dialog textarea {
  width: 100%;
  border: 1px solid var(--border-medium);
  border-radius: var(--radius-sm);
  padding: 12px 14px;
  resize: vertical;
  font: inherit;
  color: var(--text-primary);
  background: white;
}

.forum-category-dialog textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(99, 119, 255, 0.12);
}

.forum-category-warning {
  margin: 14px 0 18px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.12);
  color: #92400e;
  font-size: 13px;
  line-height: 1.7;
}
</style>
