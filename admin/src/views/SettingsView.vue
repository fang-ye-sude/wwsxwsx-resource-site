<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { 
  Setting, 
  Picture, 
  Document, 
  Link, 
  InfoFilled,
  Upload,
  Delete
} from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()
const heroBackgroundUploading = ref(false)
const siteBrandAvatarUploading = ref(false)
const activeTab = ref('basic')

const form = reactive({
  site_name: '',
  site_brand_avatar_url: '',
  site_tagline: '',
  hero_title: '',
  hero_subtitle: '',
  hero_background_url: '',
  hero_keywords: '',
  remote_help_price: '',
  remote_help_description: '',
  article_detail_copyright_title: '',
  article_detail_copyright_lines: '',
  footer_note: '',
})

watch(
  () => adminStore.settings,
  (value) => {
    Object.assign(form, {
      site_name: value.site_name || '',
      site_brand_avatar_url: value.site_brand_avatar_url || '',
      site_tagline: value.site_tagline || '',
      hero_title: value.hero_title || '',
      hero_subtitle: value.hero_subtitle || '',
      hero_background_url: value.hero_background_url || '',
      hero_keywords: value.hero_keywords || '',
      remote_help_price: value.remote_help_price || '',
      remote_help_description: value.remote_help_description || '',
      article_detail_copyright_title: value.article_detail_copyright_title || '',
      article_detail_copyright_lines: value.article_detail_copyright_lines || '',
      footer_note: value.footer_note || '',
    })
  },
  {
    deep: true,
    immediate: true,
  },
)

onMounted(async () => {
  await adminStore.fetchSettings()
})

function beforeHeroBackgroundUpload(file) {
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

function beforeSiteBrandAvatarUpload(file) {
  return beforeHeroBackgroundUpload(file)
}

async function uploadHeroBackground({ file }) {
  const formData = new FormData()
  formData.append('file', file)
  heroBackgroundUploading.value = true

  try {
    const response = await fetch('/api/admin/upload', {
      method: 'POST',
      body: formData,
      credentials: 'include',
    })
    const result = await response.json().catch(() => ({}))

    if (!response.ok || result.ok === false || !result.url) {
      throw new Error(result.message || '背景图上传失败')
    }

    form.hero_background_url = result.url
    ElMessage.success('背景图上传成功')
  } catch (error) {
    ElMessage.error(error.message || '背景图上传失败')
    throw error
  } finally {
    heroBackgroundUploading.value = false
  }
}

async function uploadSiteBrandAvatar({ file }) {
  const formData = new FormData()
  formData.append('file', file)
  siteBrandAvatarUploading.value = true

  try {
    const response = await fetch('/api/admin/upload', {
      method: 'POST',
      body: formData,
      credentials: 'include',
    })
    const result = await response.json().catch(() => ({}))

    if (!response.ok || result.ok === false || !result.url) {
      throw new Error(result.message || '品牌头像上传失败')
    }

    form.site_brand_avatar_url = result.url
    ElMessage.success('品牌头像上传成功')
  } catch (error) {
    ElMessage.error(error.message || '品牌头像上传失败')
    throw error
  } finally {
    siteBrandAvatarUploading.value = false
  }
}

function clearHeroBackground() {
  form.hero_background_url = ''
}

function clearSiteBrandAvatar() {
  form.site_brand_avatar_url = ''
}

async function handleSave() {
  try {
    await adminStore.updateSettings({
      ...form,
    })
    ElMessage.success('设置已保存')
  } catch (error) {
    ElMessage.error(error.message || '设置保存失败')
  }
}
</script>

<template>
  <div class="settings-container">
    <div class="settings-header">
      <div class="header-content">
        <el-icon class="header-icon"><Setting /></el-icon>
        <div class="header-text">
          <h1>站点设置</h1>
          <p>配置网站的基本信息、首页展示和其他全局设置</p>
        </div>
      </div>
      <el-button type="primary" size="large" @click="handleSave">
        <el-icon><Document /></el-icon>
        保存所有设置
      </el-button>
    </div>

    <el-tabs v-model="activeTab" class="settings-tabs">
      <!-- 基本信息 -->
      <el-tab-pane label="基本信息" name="basic">
        <template #label>
          <span class="tab-label">
            <el-icon><InfoFilled /></el-icon>
            基本信息
          </span>
        </template>
        
        <el-card class="settings-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">站点基础配置</span>
              <el-tag type="info" size="small">必填项</el-tag>
            </div>
          </template>

          <el-form label-position="top" :model="form">
            <el-row :gutter="20">
              <el-col :span="12">
                <el-form-item label="站点名称" required>
                  <el-input 
                    v-model="form.site_name" 
                    placeholder="例如：资源聚合站"
                    size="large"
                  />
                  <template #extra>
                    <span class="form-tip">将显示在浏览器标签页和页面标题中</span>
                  </template>
                </el-form-item>
              </el-col>

              <el-col :span="12">
                <el-form-item label="站点标语">
                  <el-input 
                    v-model="form.site_tagline" 
                    placeholder="例如：发现优质资源"
                    size="large"
                  />
                  <template #extra>
                    <span class="form-tip">简短的站点描述或口号</span>
                  </template>
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item label="品牌头像（左上角）">
              <el-input
                v-model="form.site_brand_avatar_url"
                placeholder="可直接填写图片 URL，或使用下方上传"
                size="large"
              />
              <template #extra>
                <span class="form-tip">支持 JPG / PNG / WEBP / SVG，建议尺寸 64x64 或以上</span>
              </template>

              <div style="display: flex; align-items: center; gap: 12px; margin-top: 10px; flex-wrap: wrap;">
                <el-upload
                  :show-file-list="false"
                  :before-upload="beforeSiteBrandAvatarUpload"
                  :http-request="uploadSiteBrandAvatar"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                >
                  <el-button type="primary" :icon="Upload" :loading="siteBrandAvatarUploading">
                    {{ siteBrandAvatarUploading ? '上传中...' : '上传头像' }}
                  </el-button>
                </el-upload>
                <el-button
                  v-if="form.site_brand_avatar_url"
                  type="danger"
                  plain
                  :icon="Delete"
                  @click="clearSiteBrandAvatar"
                >
                  清除头像
                </el-button>
              </div>

              <div v-if="form.site_brand_avatar_url" style="margin-top: 12px;">
                <el-image
                  :src="form.site_brand_avatar_url"
                  :preview-src-list="[form.site_brand_avatar_url]"
                  fit="cover"
                  style="width: 56px; height: 56px; border-radius: 10px; border: 1px solid #e5e7eb;"
                />
              </div>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 首页设置 -->
      <el-tab-pane label="首页设置" name="homepage">
        <template #label>
          <span class="tab-label">
            <el-icon><Document /></el-icon>
            首页设置
          </span>
        </template>

        <el-card class="settings-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">Hero 区域配置</span>
              <el-tag type="primary" size="small">首页顶部</el-tag>
            </div>
          </template>

          <el-form label-position="top" :model="form">
            <el-form-item label="主标题" required>
              <el-input 
                v-model="form.hero_title" 
                placeholder="例如：探索精选资源"
                size="large"
              />
              <template #extra>
                <span class="form-tip">首页顶部的大标题，建议 10 字以内</span>
              </template>
            </el-form-item>

            <el-form-item label="副标题">
              <el-input
                v-model="form.hero_subtitle"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                placeholder="例如：汇聚优质内容，助力高效学习与工作"
              />
              <template #extra>
                <span class="form-tip">对主标题的补充说明，建议 30-50 字</span>
              </template>
            </el-form-item>

            <el-form-item label="关键词标签">
              <el-input
                v-model="form.hero_keywords"
                placeholder='例如：资源聚合,更新归档,精选内容（用逗号分隔）'
              />
              <template #extra>
                <span class="form-tip">首页展示的关键词标签，用逗号分隔</span>
              </template>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card class="settings-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">背景图设置</span>
              <el-tag type="warning" size="small">可选</el-tag>
            </div>
          </template>

          <el-form label-position="top" :model="form">
            <el-form-item label="首页背景图">
              <div class="upload-area">
                <el-upload
                  v-if="!form.hero_background_url"
                  class="background-uploader"
                  drag
                  :show-file-list="false"
                  :before-upload="beforeHeroBackgroundUpload"
                  :http-request="uploadHeroBackground"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                >
                  <el-icon class="upload-icon" :class="{ 'is-loading': heroBackgroundUploading }">
                    <Upload />
                  </el-icon>
                  <div class="upload-text">
                    <p class="upload-title">{{ heroBackgroundUploading ? '上传中...' : '点击或拖拽图片到此处上传' }}</p>
                    <p class="upload-hint">支持 JPG、PNG、GIF、WebP、SVG 格式，大小不超过 10MB</p>
                  </div>
                </el-upload>

                <div v-else class="background-preview">
                  <el-image
                    class="preview-image"
                    :src="form.hero_background_url"
                    :preview-src-list="[form.hero_background_url]"
                    fit="cover"
                    preview-teleported
                  />
                  <div class="preview-actions">
                    <el-button type="danger" :icon="Delete" @click="clearHeroBackground">
                      删除背景图
                    </el-button>
                    <el-upload
                      :show-file-list="false"
                      :before-upload="beforeHeroBackgroundUpload"
                      :http-request="uploadHeroBackground"
                      accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                    >
                      <el-button type="primary" :icon="Upload" :loading="heroBackgroundUploading">
                        {{ heroBackgroundUploading ? '上传中...' : '重新上传' }}
                      </el-button>
                    </el-upload>
                  </div>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 其他设置 -->
      <el-tab-pane label="其他设置" name="other">
        <template #label>
          <span class="tab-label">
            <el-icon><Link /></el-icon>
            其他设置
          </span>
        </template>

        <el-card class="settings-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span class="card-title">链接与页脚</span>
            </div>
          </template>

          <el-form label-position="top" :model="form">
            <el-form-item label="远程帮助价格（元）">
              <el-input
                v-model="form.remote_help_price"
                placeholder="例如：29.90"
              />
              <template #extra>
                <span class="form-tip">文章详情页“远程帮助”按钮下单金额</span>
              </template>
            </el-form-item>

            <el-form-item label="远程帮助说明">
              <el-input
                v-model="form.remote_help_description"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                placeholder="支付完成后请填写姓名和联系方式，技术人员会尽快联系你安排远程支持。"
              />
              <template #extra>
                <span class="form-tip">显示在文章详情页远程帮助卡片和支付流程中的说明文案</span>
              </template>
            </el-form-item>

            <el-form-item label="版权声明标题">
              <el-input
                v-model="form.article_detail_copyright_title"
                placeholder="例如：版权声明"
              />
              <template #extra>
                <span class="form-tip">显示在文章详情页版权声明模块顶部</span>
              </template>
            </el-form-item>

            <el-form-item label="版权声明内容">
              <el-input
                v-model="form.article_detail_copyright_lines"
                type="textarea"
                :autosize="{ minRows: 8, maxRows: 14 }"
                placeholder="每行一条声明内容"
              />
              <template #extra>
                <span class="form-tip">每行会渲染为一条版权声明，适合填写站点名称、网址、侵权联系说明等</span>
              </template>
            </el-form-item>

            <el-form-item label="页脚说明">
              <el-input
                v-model="form.footer_note"
                type="textarea"
                :autosize="{ minRows: 4, maxRows: 8 }"
                placeholder="例如：© 2026 资源站. All rights reserved."
              />
              <template #extra>
                <span class="form-tip">显示在页面底部的版权或说明信息</span>
              </template>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 底部保存按钮 -->
    <div class="settings-footer">
      <el-alert type="info" :closable="false" show-icon>
        <template #title>
          <span>修改设置后请点击"保存所有设置"按钮使更改生效</span>
        </template>
      </el-alert>
      <el-button type="primary" size="large" @click="handleSave">
        <el-icon><Document /></el-icon>
        保存所有设置
      </el-button>
    </div>
  </div>
</template>

<style scoped>
.settings-container {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 24px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.header-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  font-size: 40px;
  color: var(--el-color-primary);
}

.header-text h1 {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 4px;
  color: #303133;
}

.header-text p {
  font-size: 14px;
  color: #909399;
  margin: 0;
}

.settings-tabs {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.settings-tabs :deep(.el-tabs__header) {
  margin-bottom: 24px;
}

.settings-tabs :deep(.el-tabs__item) {
  font-size: 15px;
  font-weight: 500;
  padding: 0 24px;
  height: 48px;
  line-height: 48px;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.settings-card {
  margin-bottom: 20px;
  border: 1px solid #f0f0f0;
}

.settings-card:last-child {
  margin-bottom: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.form-tip {
  font-size: 13px;
  color: #909399;
  line-height: 1.5;
}

.upload-area {
  width: 100%;
}

.background-uploader {
  width: 100%;
}

.background-uploader :deep(.el-upload) {
  width: 100%;
}

.background-uploader :deep(.el-upload-dragger) {
  width: 100%;
  height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px dashed #dcdfe6;
  border-radius: 12px;
  background: #fafafa;
  transition: all 0.3s;
}

.background-uploader :deep(.el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  background: #f5f7fa;
}

.upload-icon {
  font-size: 64px;
  color: #c0c4cc;
  margin-bottom: 16px;
}

.upload-icon.is-loading {
  animation: rotating 2s linear infinite;
}

@keyframes rotating {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.upload-text {
  text-align: center;
}

.upload-title {
  font-size: 16px;
  font-weight: 500;
  color: #606266;
  margin: 0 0 8px;
}

.upload-hint {
  font-size: 13px;
  color: #909399;
  margin: 0;
}

.background-preview {
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e4e7ed;
}

.preview-image {
  width: 100%;
  height: 320px;
  display: block;
}

.preview-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding: 16px;
  background: #f5f7fa;
  border-top: 1px solid #e4e7ed;
}

.settings-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 24px;
  padding: 20px 24px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.settings-footer .el-alert {
  flex: 1;
  margin-right: 20px;
}
</style>
