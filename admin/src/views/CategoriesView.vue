<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Folder, Edit, Delete, InfoFilled } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()

const dialogVisible = ref(false)
const saving = ref(false)
const currentId = ref(null)
const formState = reactive({
  parent_id: null,
  name: '',
  slug: '',
  description: '',
  accent_color: '#6377ff',
  icon_text: '',
  sort_order: 0,
})

const treeData = computed(() => adminStore.categoriesTree || [])
const parentOptions = computed(() => {
  const options = [{ id: null, name: '无（一级分类）' }]
  const flat = adminStore.categoriesFlat || []
  flat.filter((item) => !item.parent_id).forEach((item) => {
    options.push({ id: item.id, name: item.name })
  })
  return options
})

const treeProps = {
  children: 'children',
}

function resetForm(item = null) {
  formState.parent_id = item?.parent_id || null
  formState.name = item?.name || ''
  formState.slug = item?.slug || ''
  formState.description = item?.description || ''
  formState.accent_color = item?.accent_color || '#6377ff'
  formState.icon_text = item?.icon_text || ''
  formState.sort_order = item?.sort_order || 0
  currentId.value = item?.id || null
}

async function loadData() {
  await adminStore.fetchCategoriesTree()
  await adminStore.fetchCategoriesFlat()
}

function openCreate(parentId = null) {
  resetForm()
  formState.parent_id = parentId
  dialogVisible.value = true
}

function openEdit(item) {
  resetForm(item)
  dialogVisible.value = true
}

async function handleSave() {
  if (!formState.name.trim()) {
    ElMessage.warning('请输入分类名称')
    return
  }

  saving.value = true
  try {
    await adminStore.saveCategory({
      ...formState,
      icon_text: formState.icon_text || formState.name.slice(0, 1),
    }, currentId.value)
    ElMessage.success('保存成功')
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete(item) {
  const hasChildren = (item.children || []).length > 0
  const message = hasChildren
    ? `确认删除"${item.name}"及其所有子分类？相关文章也会被删除。`
    : `确认删除"${item.name}"？相关文章也会被删除。`

  try {
    await ElMessageBox.confirm(message, '删除确认', { type: 'warning' })
    await adminStore.deleteCategory(item.id)
    ElMessage.success('删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

function getArticleCount(item) {
  let count = item.article_count || 0
  if (item.children) {
    item.children.forEach((child) => {
      count += child.article_count || 0
    })
  }
  return count
}

function getLevelLabel(item) {
  return item.parent_id ? '二级分类' : '一级分类'
}

onMounted(loadData)
</script>

<template>
  <div class="categories-container">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-info">
            <h3 class="header-title">
              <el-icon><Folder /></el-icon>
              <div class="title-text">
                <span class="main-title">分类管理</span>
                <span class="sub-title">Category Management</span>
              </div>
            </h3>
            <p class="header-description">
              <el-icon><InfoFilled /></el-icon>
              分类采用层级结构，一级分类作为顶部菜单，二级分类作为下拉项，支持拖拽排序
            </p>
          </div>
          <div class="header-stats">
            <div class="stat-item">
              <span class="stat-value">{{ treeData.length }}</span>
              <span class="stat-label">一级分类</span>
            </div>
            <div class="stat-divider"></div>
            <div class="stat-item">
              <span class="stat-value">{{ (adminStore.categoriesFlat || []).length - treeData.length }}</span>
              <span class="stat-label">二级分类</span>
            </div>
          </div>
          <div class="header-actions">
            <el-button type="primary" :icon="Plus" @click="openCreate(null)">
              新增一级分类
            </el-button>
          </div>
        </div>
      </template>

      <el-table
        v-if="treeData.length"
        :data="treeData"
        row-key="id"
        default-expand-all
        :tree-props="treeProps"
        style="width: 100%"
        table-layout="fixed"
        class="category-table"
      >
        <el-table-column label="分类名称" min-width="180">
          <template #default="{ row }">
            <div class="category-cell">
              <el-tag
                :style="{
                  color: row.accent_color,
                  backgroundColor: `${row.accent_color}18`,
                  borderColor: `${row.accent_color}40`,
                }"
                size="small"
              >
                {{ row.icon_text || row.name.slice(0, 1) }}
              </el-tag>
              <div class="category-cell__main">
                <strong class="category-cell__name">{{ row.name }}</strong>
                <span v-if="row.description" class="category-cell__description">{{ row.description }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="层级" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.parent_id ? 'success' : 'primary'" round size="small">
              {{ getLevelLabel(row) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="Slug" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag type="info" effect="plain" size="small">{{ row.slug }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="资源数" width="70" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ getArticleCount(row) }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="主题色" width="90" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :style="{
                color: row.accent_color,
                backgroundColor: `${row.accent_color}18`,
                borderColor: `${row.accent_color}40`,
              }"
            >
              {{ row.accent_color }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="排序" width="60" align="center" prop="sort_order" />

        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button
                v-if="!row.parent_id"
                link
                type="primary"
                size="small"
                :icon="Plus"
                @click.stop="openCreate(row.id)"
              >
                添加子分类
              </el-button>
              <el-button
                link
                type="primary"
                size="small"
                :icon="Edit"
                @click.stop="openEdit(row)"
              >
                编辑
              </el-button>
              <el-button
                link
                type="danger"
                size="small"
                :icon="Delete"
                @click.stop="handleDelete(row)"
              >
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!treeData.length" description="暂无分类数据" />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="currentId ? '编辑分类' : '新增分类'"
      width="520px"
      :close-on-click-modal="false"
    >
      <el-form label-position="top">
        <el-form-item label="父级分类">
          <el-select v-model="formState.parent_id" style="width: 100%">
            <el-option
              v-for="opt in parentOptions"
              :key="opt.id"
              :label="opt.name"
              :value="opt.id"
            />
          </el-select>
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="分类名称" required>
              <el-input v-model="formState.name" placeholder="如：网游MOD" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Slug">
              <el-input v-model="formState.slug" placeholder="自动生成" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="描述">
          <el-input
            v-model="formState.description"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="分类描述"
          />
        </el-form-item>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="图标文字">
              <el-input v-model="formState.icon_text" placeholder="单字" maxlength="2" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="主题色">
              <el-color-picker v-model="formState.accent_color" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="排序值">
              <el-input-number v-model="formState.sort_order" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button :loading="saving" type="primary" @click="handleSave">
            {{ saving ? '保存中...' : '保存' }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
/* 整体容器 */
.categories-container {
  padding: 16px;
  background: #f1f5f9;
  min-height: calc(100vh - 64px);
}

/* 卡片头部美化 - 更紧凑 */
:deep(.admin-panel) {
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
}

:deep(.admin-panel .el-card__header) {
  padding: 0;
  border-bottom: 1px solid #f1f5f9;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  gap: 16px;
}

.header-info {
  flex: 1;
}

.header-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-title :deep(.el-icon) {
  color: #3b82f6;
  font-size: 18px;
}

.header-description {
  display: none; /* 隐藏描述以节省空间，使界面更紧凑 */
}

/* 头部统计区域 - 更紧凑 */
.header-stats {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}

.stat-item {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-value {
  font-size: 16px;
  font-weight: 700;
  color: #3b82f6;
}

.stat-label {
  font-size: 11px;
  color: #64748b;
}

.stat-divider {
  width: 1px;
  height: 12px;
  background: #e2e8f0;
}

.title-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.main-title {
  font-size: 16px;
  font-weight: 600;
}

.sub-title {
  font-size: 11px;
  color: #94a3b8;
  text-transform: uppercase;
}

.header-actions :deep(.el-button--primary) {
  padding: 6px 12px;
  font-size: 13px;
  border-radius: 4px;
}

/* 表格美化 - 强调层级关系 */
.category-table {
  margin: 0;
}

:deep(.category-table .el-table__header th) {
  background: #f8fafc;
  color: #475569;
  font-weight: 600;
  font-size: 12px;
  padding: 8px;
  height: 40px;
}

:deep(.category-table .el-table__row td) {
  padding: 8px;
  border-bottom: 1px solid #f1f5f9;
}

/* 重点：通过缩进和图标强调层级 */
:deep(.el-table__row--level-1) {
  background-color: #fafafa;
}

:deep(.el-table__indent) {
  padding-left: 16px !important;
}

/* 分类单元格美化 */
.category-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.category-cell :deep(.el-tag) {
  font-weight: 700;
  height: 20px;
  padding: 0 6px;
  line-height: 18px;
  font-size: 11px;
  border-radius: 4px;
}

.category-cell__name {
  color: #1e293b;
  font-weight: 500;
  font-size: 13px;
}

.category-cell__description {
  color: #94a3b8;
  font-size: 11px;
  margin-left: 8px;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 层级标签美化 - 更加明显 */
:deep(.el-tag--primary) {
  background: #3b82f6;
  border: none;
  color: white;
  font-size: 10px;
}

:deep(.el-tag--success) {
  background: #10b981;
  border: none;
  color: white;
  font-size: 10px;
}

/* 操作按钮美化 - 紧凑 */
.table-actions :deep(.el-button) {
  padding: 2px 4px;
  font-size: 12px;
}

/* 对话框美化 - 紧凑 */
:deep(.el-dialog__body) {
  padding: 16px 24px;
}

:deep(.el-form-item) {
  margin-bottom: 12px;
}

.dialog-footer {
  padding: 12px 24px;
}
</style>
