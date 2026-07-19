<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()

const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const editingIndex = ref(-1)
const channels = ref([])
const avatarUploading = ref(false)

const formState = reactive({
  id: '',
  name: '',
  subtitle: '',
  accent: '#4b83ff',
  members: '',
  avatar_url: '',
  link_url: '',
})

const hasChannels = computed(() => channels.value.length > 0)

function createEmptyChannel() {
  return {
    id: '',
    name: '',
    subtitle: '',
    accent: '#4b83ff',
    members: '',
    avatar_url: '',
    link_url: '',
  }
}

function beforeAvatarUpload(file) {
  const isImage = /^image\//.test(file.type)
  const isWithinLimit = file.size / 1024 / 1024 < 10

  if (!isImage) {
    ElMessage.error('只能上传图片文件')
    return false
  }

  if (!isWithinLimit) {
    ElMessage.error('图片大小不能超过 10MB')
    return false
  }

  return true
}

async function handleAvatarUpload({ file }) {
  const formPayload = new FormData()
  formPayload.append('file', file)
  avatarUploading.value = true

  try {
    const response = await fetch('/api/admin/upload', {
      method: 'POST',
      body: formPayload,
      credentials: 'include',
    })
    const result = await response.json().catch(() => ({}))

    if (!response.ok || result.ok === false || !result.url) {
      throw new Error(result.message || '头像上传失败')
    }

    formState.avatar_url = result.url
    ElMessage.success('头像上传成功')
  } catch (error) {
    ElMessage.error(error.message || '头像上传失败')
    throw error
  } finally {
    avatarUploading.value = false
  }
}

function normalizeChannel(channel = {}, index = 0) {
  const name = String(channel.name || '').trim()
  const fallbackId = name
    ? name
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : `community-channel-${index + 1}`

  return {
    id: String(channel.id || '').trim() || fallbackId,
    name,
    subtitle: String(channel.subtitle || '').trim(),
    accent: String(channel.accent || '').trim() || '#4b83ff',
    members: String(channel.members || '').trim(),
    avatar_url: String(channel.avatar_url || '').trim(),
    link_url: String(channel.link_url || '').trim(),
  }
}

function parseChannelsSetting(value) {
  if (!value) {
    return []
  }

  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map((item, index) => normalizeChannel(item, index)) : []
  } catch (error) {
    ElMessage.warning('当前社群卡片配置不是合法 JSON，已按空列表处理')
    return []
  }
}

async function loadChannels() {
  loading.value = true

  try {
    await adminStore.fetchSettings()
    channels.value = parseChannelsSetting(adminStore.settings.community_channels)
  } catch (error) {
    ElMessage.error(error.message || '社群卡片加载失败')
  } finally {
    loading.value = false
  }
}

function resetForm(channel = null) {
  const next = channel ? { ...channel } : createEmptyChannel()
  Object.assign(formState, next)
}

function openCreate() {
  editingIndex.value = -1
  resetForm()
  dialogVisible.value = true
}

function openEdit(channel, index) {
  editingIndex.value = index
  resetForm(channel)
  dialogVisible.value = true
}

function validateChannel(channel, currentIndex = -1) {
  if (!channel.name) {
    return '请填写卡片名称'
  }

  if (!channel.subtitle) {
    return '请填写卡片简介'
  }

  if (!channel.link_url) {
    return '请填写跳转链接'
  }

  if (!channel.avatar_url) {
    return '请填写头像地址'
  }

  const duplicateId = channels.value.findIndex((item, index) => item.id === channel.id && index !== currentIndex)
  if (duplicateId >= 0) {
    return '卡片 ID 重复了，请修改后重试'
  }

  return ''
}

function handleSaveChannel() {
  const nextChannel = normalizeChannel(formState, editingIndex.value >= 0 ? editingIndex.value : channels.value.length)
  const validationMessage = validateChannel(nextChannel, editingIndex.value)

  if (validationMessage) {
    ElMessage.warning(validationMessage)
    return
  }

  if (editingIndex.value >= 0) {
    channels.value.splice(editingIndex.value, 1, nextChannel)
  } else {
    channels.value.push(nextChannel)
  }

  dialogVisible.value = false
}

async function handleDelete(index) {
  const channel = channels.value[index]

  try {
    await ElMessageBox.confirm(`确认删除“${channel.name}”这张社群卡片吗？`, '删除确认', {
      type: 'warning',
    })

    channels.value.splice(index, 1)
    ElMessage.success('社群卡片已删除')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

function moveChannel(index, direction) {
  const targetIndex = index + direction

  if (targetIndex < 0 || targetIndex >= channels.value.length) {
    return
  }

  const next = [...channels.value]
  const [moved] = next.splice(index, 1)
  next.splice(targetIndex, 0, moved)
  channels.value = next
}

async function handleSubmit() {
  saving.value = true

  try {
    const normalizedChannels = channels.value.map((item, index) => normalizeChannel(item, index))

    for (let index = 0; index < normalizedChannels.length; index += 1) {
      const validationMessage = validateChannel(normalizedChannels[index], index)

      if (validationMessage) {
        throw new Error(`第 ${index + 1} 张卡片：${validationMessage}`)
      }
    }

    await adminStore.updateSettings({
      community_channels: JSON.stringify(normalizedChannels),
    })

    channels.value = normalizedChannels
    ElMessage.success('首页社群卡片已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(loadChannels)
</script>

<template>
  <div class="community-channels-page">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="card-header">
          <div>
            <h3 class="header-title">首页社群卡片</h3>
            <p class="header-description">
              在这里直接维护首页社群卡片，不需要再手写 JSON。你可以新增、编辑、删除和调整顺序。
            </p>
          </div>
          <div class="header-actions">
            <el-button type="primary" @click="openCreate">新增卡片</el-button>
            <el-button :loading="saving" type="success" @click="handleSubmit">保存全部</el-button>
          </div>
        </div>
      </template>

      <el-skeleton :loading="loading" animated>
        <template #template>
          <div class="channel-grid">
            <div v-for="item in 3" :key="item" class="channel-card channel-card--placeholder"></div>
          </div>
        </template>

        <template #default>
          <el-empty v-if="!hasChannels" description="还没有社群卡片，先新增一张吧" />

          <div v-else class="channel-grid">
            <article
              v-for="(channel, index) in channels"
              :key="`${channel.id}-${index}`"
              class="channel-card"
              :style="{ '--accent-color': channel.accent || '#4b83ff' }"
            >
              <div class="channel-card__preview">
                <img :src="channel.avatar_url" :alt="channel.name" class="channel-card__avatar" />
                <div class="channel-card__content">
                  <strong>{{ channel.name }}</strong>
                  <span>{{ channel.subtitle }}</span>
                  <em>{{ channel.members || '未填写成员数' }}</em>
                </div>
              </div>

              <dl class="channel-card__meta">
                <div>
                  <dt>ID</dt>
                  <dd>{{ channel.id }}</dd>
                </div>
                <div>
                  <dt>跳转链接</dt>
                  <dd>{{ channel.link_url }}</dd>
                </div>
              </dl>

              <div class="channel-card__actions">
                <el-button link type="primary" @click="openEdit(channel, index)">编辑</el-button>
                <el-button link @click="moveChannel(index, -1)" :disabled="index === 0">上移</el-button>
                <el-button link @click="moveChannel(index, 1)" :disabled="index === channels.length - 1">下移</el-button>
                <el-button link type="danger" @click="handleDelete(index)">删除</el-button>
              </div>
            </article>
          </div>
        </template>
      </el-skeleton>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingIndex >= 0 ? '编辑社群卡片' : '新增社群卡片'"
      width="680px"
      :close-on-click-modal="false"
    >
      <el-form label-position="top">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="卡片名称" required>
              <el-input v-model="formState.name" placeholder="例如：TG 交流群" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="卡片 ID">
              <el-input v-model="formState.id" placeholder="留空时会根据名称自动生成" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="简介文案" required>
          <el-input v-model="formState.subtitle" placeholder="例如：有任何问题都可在群里交流" />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="成员数">
              <el-input v-model="formState.members" placeholder="例如：2.8k" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="主题色">
              <el-input v-model="formState.accent" placeholder="#4b83ff" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="头像" required>
          <div class="channel-form-upload">
            <div v-if="formState.avatar_url" class="channel-form-upload__preview">
              <el-image
                :src="formState.avatar_url"
                :preview-src-list="[formState.avatar_url]"
                fit="cover"
                class="channel-form-upload__image"
              />
            </div>
            <div class="channel-form-upload__actions">
              <el-upload
                :show-file-list="false"
                :before-upload="beforeAvatarUpload"
                :http-request="handleAvatarUpload"
                accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
              >
                <el-button type="primary" :loading="avatarUploading">
                  {{ avatarUploading ? '上传中...' : '上传头像' }}
                </el-button>
              </el-upload>
              <el-button
                v-if="formState.avatar_url"
                type="danger"
                plain
                @click="formState.avatar_url = ''"
              >
                清除
              </el-button>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="跳转链接" required>
          <el-input v-model="formState.link_url" placeholder="https://example.com/group" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveChannel">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.community-channels-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: flex-start;
}

.header-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.header-description {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.6;
  max-width: 720px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.channel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.channel-card {
  border-radius: 18px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: #fff;
  padding: 18px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
  position: relative;
  overflow: hidden;
}

.channel-card::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: var(--accent-color);
}

.channel-card--placeholder {
  min-height: 180px;
  background: linear-gradient(135deg, #f8fafc, #eef2ff);
}

.channel-card__preview {
  display: flex;
  gap: 14px;
  align-items: center;
}

.channel-card__avatar {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  object-fit: cover;
  border: 2px solid color-mix(in srgb, var(--accent-color) 22%, white);
  background: #f8fafc;
}

.channel-card__content {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.channel-card__content strong {
  color: var(--text-primary);
  font-size: 16px;
}

.channel-card__content span {
  color: var(--text-secondary);
  line-height: 1.5;
}

.channel-card__content em {
  color: var(--accent-color);
  font-style: normal;
  font-weight: 600;
}

.channel-card__meta {
  margin: 16px 0 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.channel-card__meta div {
  display: grid;
  grid-template-columns: 68px 1fr;
  gap: 10px;
  font-size: 13px;
}

.channel-card__meta dt {
  color: var(--text-tertiary);
}

.channel-card__meta dd {
  margin: 0;
  color: var(--text-secondary);
  word-break: break-all;
}

.channel-card__actions {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}

@media (max-width: 768px) {
  .card-header {
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    flex-wrap: wrap;
  }
}

.channel-form-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.channel-form-upload__preview {
  width: 96px;
}

.channel-form-upload__image {
  width: 96px;
  height: 96px;
  border-radius: 14px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.channel-form-upload__actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
