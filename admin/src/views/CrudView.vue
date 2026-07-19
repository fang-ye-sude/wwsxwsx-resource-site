<script setup>
import { computed, reactive, ref, watch, onBeforeUnmount, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'

import { resourceConfigs } from '../config/resources'
import { useAdminStore } from '../stores/admin'

const route = useRoute()
const adminStore = useAdminStore()

const dialogVisible = ref(false)
const saving = ref(false)
const rowActionLoadingId = ref(null)
const currentId = ref(null)
const formState = reactive({})
const activeTab = ref('')
const editorRef = shallowRef(null)
const imageUploadingField = ref('')
const searchText = ref('')
const loading = ref(false)

const editorConfig = {
  placeholder: '请输入正文内容...',
  MENU_CONF: {
    uploadImage: {
      async customUpload(file, insertFn) {
        const formData = new FormData()
        formData.append('file', file)
        try {
          const response = await fetch('/api/admin/upload', {
            method: 'POST',
            body: formData,
            credentials: 'include',
          })
          const result = await response.json()
          if (result.url) {
            insertFn(result.url, file.name, '')
          } else {
            ElMessage.error('上传失败')
          }
        } catch (error) {
          ElMessage.error('上传失败: ' + error.message)
        }
      },
    },
  },
}

const toolbarConfig = {
  excludeKeys: ['fullScreen', 'group-video'],
}

const resourceKey = computed(() => route.meta.resource)
const config = computed(() => resourceConfigs[resourceKey.value])
const items = computed(() => adminStore.resources[resourceKey.value] || [])
const useTabs = computed(() => config.value?.useTabs && config.value?.tabs?.length > 0)
const tabs = computed(() => config.value?.tabs || [])

const paginationTotal = computed(() => {
  const key = `${resourceKey.value}Total`
  return adminStore[key] || 0
})

const paginationPage = computed({
  get() {
    const key = `${resourceKey.value}Page`
    return adminStore[key] || 1
  },
  set(val) {
    const pageKey = `${resourceKey.value}Page`
    adminStore[pageKey] = val
  },
})

const paginationLimit = computed(() => {
  const key = `${resourceKey.value}Limit`
  return adminStore[key] || 20
})

const visibleFields = computed(() =>
  (config.value?.fields || []).filter((field) =>
    typeof field.visibleWhen === 'function' ? field.visibleWhen(formState) : true,
  ),
)

const fieldsForTab = computed(() => {
  if (!useTabs.value) return { default: visibleFields.value }
  const grouped = {}
  tabs.value.forEach((tab) => {
    grouped[tab.name] = visibleFields.value.filter((f) => f.tab === tab.name)
  })
  return grouped
})

function handleCreated(editor) {
  editorRef.value = editor
}

onBeforeUnmount(() => {
  if (editorRef.value) {
    editorRef.value.destroy()
  }
})

function getFieldOptions(field) {
  if (field.optionsKey === 'categories') {
    const flat = adminStore.categoriesFlat || []
    const parentMap = new Map()
    flat.filter((category) => !category.parent_id).forEach((category) => parentMap.set(category.id, category.name))

    return flat.map((category) => {
      const parentName = category.parent_id ? parentMap.get(category.parent_id) : null
      return {
        id: category.id,
        name: parentName ? `${parentName} / ${category.name}` : category.name,
      }
    })
  }

  if (field.optionsKey === 'membershipPlans') {
    return (adminStore.membershipPlans || []).map((plan) => ({
      id: plan.id,
      name: plan.name,
    }))
  }

  if (field.optionsKey === 'forumCategories') {
    return (adminStore.resources.forumCategories || []).map((category) => ({
      id: category.id,
      name: category.name,
    }))
  }

  return field.options || []
}

function buildDefaults() {
  return config.value.createDefaults()
}

async function uploadImageFile(file) {
  const formData = new FormData()
  formData.append('file', file)
  const response = await fetch('/api/admin/upload', {
    method: 'POST',
    body: formData,
    credentials: 'include',
  })
  const result = await response.json().catch(() => ({}))

  if (!response.ok || result.ok === false || !result.url) {
    throw new Error(result.message || '图片上传失败')
  }

  return result.url
}

function beforeImageUpload(file) {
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

async function handleImageUpload(fieldProp, { file }) {
  imageUploadingField.value = fieldProp
  try {
    const url = await uploadImageFile(file)
    formState[fieldProp] = url
    ElMessage.success('图片上传成功')
  } catch (error) {
    ElMessage.error(error.message || '图片上传失败')
    throw error
  } finally {
    imageUploadingField.value = ''
  }
}

function resolveRequired(field) {
  return typeof field.required === 'function' ? field.required(formState) : Boolean(field.required)
}

function resetForm(item = null) {
  const defaults = buildDefaults()
  const next = item
    ? {
        ...defaults,
        ...item,
        tags: Array.isArray(item.tags) ? item.tags.join(', ') : item.tags || '',
      }
    : defaults

  Object.keys(formState).forEach((key) => {
    delete formState[key]
  })

  Object.assign(formState, next)
  currentId.value = item?.id || null
  
  if (useTabs.value && tabs.value.length > 0) {
    activeTab.value = tabs.value[0].name
  }
}

async function loadData(page = 1) {
  loading.value = true
  try {
    if (resourceKey.value === 'articles') {
      await adminStore.fetchCategoriesFlat()
      await adminStore.fetchMembershipPlans()
    }

    if (resourceKey.value === 'forumThreads') {
      await adminStore.fetchResource('forumCategories')
    }

    await adminStore.fetchPaginatedResource(resourceKey.value, {
      page,
      search: searchText.value || undefined,
    })
  } finally {
    loading.value = false
  }
}

async function handlePageChange(page) {
  await loadData(page)
}

async function handleSearch() {
  await loadData(1)
}

async function handleRefresh() {
  searchText.value = ''
  await loadData(1)
}

function openCreate() {
  resetForm()
  dialogVisible.value = true
}

function openEdit(item) {
  resetForm(item)
  dialogVisible.value = true
}

async function handleSave() {
  const validateMessage =
    typeof config.value?.validate === 'function' ? config.value.validate(formState) : ''

  if (validateMessage) {
    ElMessage.warning(validateMessage)
    return
  }

  saving.value = true

  try {
    await adminStore.saveResource(resourceKey.value, formState, currentId.value)
    ElMessage.success('保存成功')
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function handleForumThreadStatus(item, status) {
  if (resourceKey.value !== 'forumThreads' || rowActionLoadingId.value) return

  rowActionLoadingId.value = `${item.id}-${status}`

  try {
    await adminStore.saveResource(resourceKey.value, { ...item, status }, item.id)
    const messageMap = {
      published: '\u5df2\u901a\u8fc7\u5ba1\u6838',
      rejected: '\u5df2\u62d2\u7edd\u5e16\u5b50',
        hidden: '已下架帖子',
    }
    ElMessage.success(messageMap[status] || '\u72b6\u6001\u5df2\u66f4\u65b0')
  } catch (error) {
    ElMessage.error(error.message || '\u72b6\u6001\u66f4\u65b0\u5931\u8d25')
  } finally {
    rowActionLoadingId.value = null
  }
}

async function handleForumPostStatus(item, status) {
  if (resourceKey.value !== 'forumPosts' || rowActionLoadingId.value) return

  rowActionLoadingId.value = `${item.id}-${status}`

  try {
    await adminStore.saveResource(resourceKey.value, { ...item, status }, item.id)
    const messageMap = {
      published: '评论已通过审核',
      rejected: '评论已拒绝',
      hidden: '评论已下架',
    }
    ElMessage.success(messageMap[status] || '状态已更新')
  } catch (error) {
    ElMessage.error(error.message || '状态更新失败')
  } finally {
    rowActionLoadingId.value = null
  }
}

async function handleDelete(item) {
  try {
    await ElMessageBox.confirm(`确认删除“${item.title || item.name || item.content || '该记录'}”吗？`, '删除确认', {
      type: 'warning',
    })
    await adminStore.deleteResource(resourceKey.value, item.id)
    ElMessage.success('删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

function renderCell(column, row) {
  if (column.type === 'tags') {
    return row.tags || []
  }

  const value = row[column.prop]

  if (/_at$/.test(column.prop || '') && value) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    }
  }

  if (column.prop === 'external_purchase_price') {
    return Number(value || 0) > 0 ? '$' + Number(value).toFixed(2) : '-'
  }

  return value
}

watch(
  resourceKey,
  async () => {
    await loadData(1)
  },
  {
    immediate: true,
  },
)
</script>

<template>
  <el-space direction="vertical" fill :size="16" style="width: 100%">
    <el-card class="admin-panel" shadow="never">
      <div class="table-toolbar">
        <div class="helper-text">当前共 {{ paginationTotal }} 条记录</div>
        <div v-if="!config.readOnly && !config.disableCreate" class="table-toolbar__actions">
          <el-button type="primary" @click="openCreate">{{ config.createText }}</el-button>
        </div>
      </div>

      <el-row :gutter="16" style="margin-bottom: 16px">
        <el-col :span="16">
          <el-input
            v-model="searchText"
            :placeholder="`搜索${config.title}`"
            :prefix-icon="Search"
            clearable
            @clear="handleSearch"
            @keyup.enter="handleSearch"
          />
        </el-col>
        <el-col :span="8" style="text-align: right">
          <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
        </el-col>
      </el-row>

      <el-table :data="items" style="width: 100%" table-layout="fixed" v-loading="loading">
        <el-table-column
          v-for="column in config.columns"
          :key="column.prop"
          :label="column.label"
          :min-width="column.minWidth"
          :width="column.width"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <div v-if="column.type === 'tags'" class="tag-list">
              <el-tag v-for="tag in renderCell(column, row)" :key="tag" round size="small">
                #{{ tag }}
              </el-tag>
            </div>
            <el-tag v-else-if="column.type === 'status'" round size="small" type="info">
              {{ renderCell(column, row) }}
            </el-tag>
            <el-tag
              v-else-if="column.type === 'boolean'"
              :type="renderCell(column, row) ? 'success' : 'info'"
              round
              size="small"
            >
              {{ renderCell(column, row) ? '是' : '否' }}
            </el-tag>
            <span v-else-if="column.type === 'color'">
              <el-tag
                :style="{
                  color: row.accent_color,
                  backgroundColor: `${row.accent_color}22`,
                  borderColor: `${row.accent_color}55`,
                }"
                round
                size="small"
              >
                {{ row.accent_color }}
              </el-tag>
            </span>
            <span v-else>{{ renderCell(column, row) }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="!config.readOnly" fixed="right" label="操作" width="240">
          <template #default="{ row }">
            <el-space wrap>
              <template v-if="resourceKey === 'forumThreads'">
                <el-button
                  v-if="row.status !== 'published'"
                  link
                  type="success"
                  :loading="rowActionLoadingId === `${row.id}-published`"
                  @click="handleForumThreadStatus(row, 'published')"
                >通过</el-button>
                <el-button
                  v-if="row.status !== 'rejected'"
                  link
                  type="warning"
                  :loading="rowActionLoadingId === `${row.id}-rejected`"
                  @click="handleForumThreadStatus(row, 'rejected')"
                >拒绝</el-button>
                <el-button
                  v-if="row.status === 'published'"
                  link
                  type="warning"
                  :loading="rowActionLoadingId === `${row.id}-hidden`"
                  @click="handleForumThreadStatus(row, 'hidden')"
                >下架</el-button>
              </template>
              <template v-if="resourceKey === 'forumPosts'">
                <el-button
                  v-if="row.status !== 'published'"
                  link
                  type="success"
                  :loading="rowActionLoadingId === `${row.id}-published`"
                  @click="handleForumPostStatus(row, 'published')"
                >通过</el-button>
                <el-button
                  v-if="row.status !== 'rejected'"
                  link
                  type="warning"
                  :loading="rowActionLoadingId === `${row.id}-rejected`"
                  @click="handleForumPostStatus(row, 'rejected')"
                >拒绝</el-button>
                <el-button
                  v-if="row.status === 'published'"
                  link
                  type="warning"
                  :loading="rowActionLoadingId === `${row.id}-hidden`"
                  @click="handleForumPostStatus(row, 'hidden')"
                >下架</el-button>
              </template>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>
      <div style="display:flex; justify-content:flex-end; margin-top:16px">
        <el-pagination
          v-model:current-page="paginationPage"
          :page-size="paginationLimit"
          :total="paginationTotal"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <el-dialog 
      v-model="dialogVisible" 
      :title="currentId ? `编辑${config.title}` : config.createText" 
      :width="useTabs ? '900px' : '760px'" 
      :close-on-click-modal="false" 
      class="responsive-dialog"
      :destroy-on-close="true"
    >
      <el-form label-position="top">
        <template v-if="useTabs">
          <el-tabs v-model="activeTab" type="border-card">
            <el-tab-pane v-for="tab in tabs" :key="tab.name" :label="tab.label" :name="tab.name">
              <el-row :gutter="16">
                <el-col
                  v-for="field in fieldsForTab[tab.name]"
                  :key="field.prop"
                  :span="field.full ? 24 : 12"
                >
                  <el-form-item :label="field.label" :required="resolveRequired(field)">
                    <el-input
                      v-if="field.component === 'input'"
                      v-model="formState[field.prop]"
                      :placeholder="field.placeholder"
                      :disabled="field.disabled"
                    />
                    <el-input
                      v-else-if="field.component === 'number'"
                      v-model.number="formState[field.prop]"
                      :placeholder="field.placeholder"
                      :min="field.min"
                      :step="field.step || 'any'"
                      type="number"
                    />
                    <el-input
                      v-else-if="field.component === 'textarea'"
                      v-model="formState[field.prop]"
                      :autosize="{ minRows: field.rows || 4, maxRows: (field.rows || 4) + 6 }"
                      :placeholder="field.placeholder"
                      :disabled="field.disabled"
                      type="textarea"
                    />
                    <el-date-picker
                      v-else-if="field.component === 'datetime'"
                      v-model="formState[field.prop]"
                      type="datetime"
                      style="width: 100%"
                      :placeholder="field.placeholder"
                      value-format="YYYY-MM-DDTHH:mm:ss.000Z"
                    />
                    <div v-else-if="field.component === 'richtext'" class="richtext-wrapper">
                      <Toolbar
                        :editor="editorRef"
                        :default-config="toolbarConfig"
                        mode="default"
                        class="richtext-toolbar"
                      />
                      <Editor
                        v-model="formState[field.prop]"
                        :default-config="editorConfig"
                        mode="default"
                        class="richtext-editor"
                        @on-created="handleCreated"
                      />
                    </div>
                    <el-select
                      v-else-if="field.component === 'select'"
                      v-model="formState[field.prop]"
                      style="width: 100%"
                    >
                      <el-option
                        v-for="option in getFieldOptions(field)"
                        :key="option.value || option.id"
                        :label="option.label || option.name"
                        :value="option.value || option.id"
                        :disabled="option.disabled"
                      />
                    </el-select>
                    <el-switch
                      v-else-if="field.component === 'switch'"
                      v-model="formState[field.prop]"
                    />
                    <template v-else-if="field.component === 'image-upload'">
                      <div class="crud-image-upload">
                        <div v-if="formState[field.prop]" class="crud-image-upload__preview">
                          <el-image
                            :src="formState[field.prop]"
                            :preview-src-list="[formState[field.prop]]"
                            fit="cover"
                            class="crud-image-upload__image"
                          />
                        </div>
                        <div class="crud-image-upload__actions">
                          <el-upload
                            :show-file-list="false"
                            :before-upload="beforeImageUpload"
                            :http-request="(options) => handleImageUpload(field.prop, options)"
                            accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                          >
                            <el-button type="primary" :loading="imageUploadingField === field.prop">
                              {{ imageUploadingField === field.prop ? '上传中...' : '上传图片' }}
                            </el-button>
                          </el-upload>
                          <el-button
                            v-if="formState[field.prop]"
                            type="danger"
                            plain
                            @click="formState[field.prop] = ''"
                          >
                            清除
                          </el-button>
                        </div>
                      </div>
                    </template>
                  </el-form-item>
                </el-col>
              </el-row>
            </el-tab-pane>
          </el-tabs>
        </template>

        <template v-else>
          <el-row :gutter="16">
            <el-col
              v-for="field in visibleFields"
              :key="field.prop"
              :span="field.full ? 24 : 12"
            >
              <el-form-item :label="field.label" :required="resolveRequired(field)">
                <el-input
                  v-if="field.component === 'input'"
                  v-model="formState[field.prop]"
                  :placeholder="field.placeholder"
                  :disabled="field.disabled"
                />
                <el-input
                  v-else-if="field.component === 'number'"
                  v-model.number="formState[field.prop]"
                  :placeholder="field.placeholder"
                  :min="field.min"
                  :step="field.step || 'any'"
                  type="number"
                />
                <el-input
                  v-else-if="field.component === 'textarea'"
                  v-model="formState[field.prop]"
                  :autosize="{ minRows: field.rows || 4, maxRows: (field.rows || 4) + 6 }"
                  :placeholder="field.placeholder"
                  :disabled="field.disabled"
                  type="textarea"
                />
                <el-date-picker
                  v-else-if="field.component === 'datetime'"
                  v-model="formState[field.prop]"
                  type="datetime"
                  style="width: 100%"
                  :placeholder="field.placeholder"
                  value-format="YYYY-MM-DDTHH:mm:ss.000Z"
                />
                <el-select
                  v-else-if="field.component === 'select'"
                  v-model="formState[field.prop]"
                  style="width: 100%"
                >
                  <el-option
                    v-for="option in getFieldOptions(field)"
                    :key="option.value || option.id"
                    :label="option.label || option.name"
                    :value="option.value || option.id"
                    :disabled="option.disabled"
                  />
                </el-select>
                <el-switch
                  v-else-if="field.component === 'switch'"
                  v-model="formState[field.prop]"
                />
                <template v-else-if="field.component === 'image-upload'">
                  <div class="crud-image-upload">
                    <div v-if="formState[field.prop]" class="crud-image-upload__preview">
                      <el-image
                        :src="formState[field.prop]"
                        :preview-src-list="[formState[field.prop]]"
                        fit="cover"
                        class="crud-image-upload__image"
                      />
                    </div>
                    <div class="crud-image-upload__actions">
                      <el-upload
                        :show-file-list="false"
                        :before-upload="beforeImageUpload"
                        :http-request="(options) => handleImageUpload(field.prop, options)"
                        accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                      >
                        <el-button type="primary" :loading="imageUploadingField === field.prop">
                          {{ imageUploadingField === field.prop ? '上传中...' : '上传图片' }}
                        </el-button>
                      </el-upload>
                      <el-button
                        v-if="formState[field.prop]"
                        type="danger"
                        plain
                        @click="formState[field.prop] = ''"
                      >
                        清除
                      </el-button>
                    </div>
                  </div>
                </template>
              </el-form-item>
            </el-col>
          </el-row>
        </template>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button :loading="saving" type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </el-space>
</template>

<style scoped>
.crud-image-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crud-image-upload__preview {
  width: 200px;
  max-width: 100%;
}

.crud-image-upload__image {
  width: 200px;
  max-width: 100%;
  height: 120px;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.crud-image-upload__actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
</style>

<style scoped>
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-list .el-tag {
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:deep(.responsive-dialog) {
  max-width: 90vw;
}

:deep(.responsive-dialog .el-dialog__body) {
  padding-top: 10px;
}

:deep(.el-tabs--border-card) {
  border-radius: 8px;
  box-shadow: none;
}

:deep(.el-tabs__content) {
  padding: 16px;
  max-height: 55vh;
  overflow-y: auto;
}

.richtext-wrapper {
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
  overflow: hidden;
  width: 100%;
}

.richtext-toolbar {
  border-bottom: 1px solid var(--el-border-color);
}

.richtext-editor {
  height: 320px;
  overflow-y: hidden;
}

:deep(.richtext-editor .w-e-text-container) {
  background-color: #fff;
}

:deep(.richtext-editor .w-e-scroll) {
  overflow-y: auto !important;
}

@media (max-width: 768px) {
  :deep(.responsive-dialog) {
    width: 95% !important;
  }
  
  :deep(.el-col-12) {
    flex: 0 0 100%;
    max-width: 100%;
  }
  
  .richtext-editor {
    height: 250px;
  }
}
</style>
