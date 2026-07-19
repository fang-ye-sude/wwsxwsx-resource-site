<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Edit, Delete, Plus, Search, Refresh } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()

const searchText = ref('')
const roleFilter = ref('')
const statusFilter = ref('')
const dialogVisible = ref(false)
const dialogTitle = ref('新增用户')
const submitting = ref(false)
const avatarUploading = ref(false)
const formData = ref({
  id: null,
  username: '',
  nickname: '',
  password: '',
  role: 'user',
  status: 'active',
  avatar_url: '',
  plan_name: '',
  membership_plan_id: null,
  membership_started_at: null,
  membership_expires_at: null,
})

const roleOptions = [
  { label: '全部角色', value: '' },
  { label: '管理员', value: 'admin' },
  { label: '免费用户', value: 'user' },
  { label: 'VIP¹', value: 'vip1' },
  { label: 'VIP²', value: 'vip2' },
  { label: 'VIP³', value: 'vip3' },
]

const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '正常', value: 'active' },
  { label: '禁用', value: 'inactive' },
]

const filteredUsers = computed(() => adminStore.users || [])

const membershipPlans = computed(() => adminStore.membershipPlans || [])

function getRoleLabel(role) {
  const map = { admin: '管理员', user: '免费用户', vip1: 'VIP¹', vip2: 'VIP²', vip3: 'VIP³' }
  return map[role] || role
}

function getRoleType(role) {
  if (role === 'admin') return 'danger'
  if (role.startsWith('vip')) return 'warning'
  return ''
}

function getStatusLabel(status) {
  return status === 'active' ? '正常' : '禁用'
}

function getStatusType(status) {
  return status === 'active' ? 'success' : 'info'
}

function formatDate(dateString) {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatMembershipExpiry(row) {
  if (!row.plan_name && !row.membership_expires_at) return '无会员'
  if (!row.membership_expires_at) return '永久'
  const date = new Date(row.membership_expires_at)
  const now = new Date()
  if (date < now) return '已过期'
  return formatDate(row.membership_expires_at)
}

async function handleSearch() {
  await loadUsers(1)
}

async function handlePageChange(page) {
  await loadUsers(page)
}

async function loadUsers(page = 1) {
  await adminStore.fetchUsers({
    page,
    search: searchText.value || undefined,
    role: roleFilter.value || undefined,
    status: statusFilter.value || undefined,
  })
}

function resetForm() {
  formData.value = {
    id: null,
    username: '',
    nickname: '',
    password: '',
    role: 'user',
    status: 'active',
    avatar_url: '',
    plan_name: '',
    membership_plan_id: null,
    membership_started_at: null,
    membership_expires_at: null,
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

    formData.value.avatar_url = result.url
    ElMessage.success('头像上传成功')
  } catch (error) {
    ElMessage.error(error.message || '头像上传失败')
    throw error
  } finally {
    avatarUploading.value = false
  }
}

function openCreateDialog() {
  resetForm()
  dialogTitle.value = '新增用户'
  dialogVisible.value = true
}

function openEditDialog(user) {
  formData.value = {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    password: '',
    role: user.role,
    status: user.status,
    avatar_url: user.avatar_url || '',
    plan_name: user.plan_name || '',
    membership_plan_id: user.membership_plan_id || null,
    membership_started_at: user.membership_started_at || null,
    membership_expires_at: user.membership_expires_at || null,
  }
  dialogTitle.value = '编辑用户'
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formData.value.username?.trim()) {
    ElMessage.warning('请输入用户名')
    return
  }

  if (!formData.value.nickname?.trim()) {
    ElMessage.warning('请输入昵称')
    return
  }

  if (!formData.value.id && !formData.value.password) {
    ElMessage.warning('新增用户时密码不能为空')
    return
  }

  if (formData.value.password && formData.value.password.length < 6) {
    ElMessage.warning('密码长度不能少于 6 位')
    return
  }

  submitting.value = true

  try {
    const payload = {
      username: formData.value.username.trim(),
      nickname: formData.value.nickname.trim(),
      role: formData.value.role,
      status: formData.value.status,
      avatar_url: formData.value.avatar_url?.trim() || '',
      plan_name: formData.value.plan_name?.trim() || '',
      membership_plan_id: formData.value.membership_plan_id || null,
      membership_started_at: formData.value.membership_started_at || null,
      membership_expires_at: formData.value.membership_expires_at || null,
    }

    if (formData.value.password) {
      payload.password = formData.value.password
    }

    await adminStore.saveUser(payload, formData.value.id)
    ElMessage.success(formData.value.id ? '用户更新成功' : '用户创建成功')
    dialogVisible.value = false
    resetForm()
  } catch (error) {
    ElMessage.error(error.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function handleDelete(user) {
  try {
    await ElMessageBox.confirm(`确定要删除用户"${user.nickname}"吗？此操作不可恢复。`, '确认删除', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })

    await adminStore.deleteUser(user.id)
    ElMessage.success('用户删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除失败')
    }
  }
}

async function handleRefresh() {
  searchText.value = ''
  roleFilter.value = ''
  statusFilter.value = ''
  await loadUsers(1)
  ElMessage.success('刷新成功')
}

function handleMembershipPlanChange(planId) {
  const plan = membershipPlans.value.find((p) => p.id === planId)
  if (plan) {
    formData.value.plan_name = plan.name
    
    // Auto-set role based on plan
    const name = plan.name || ''
    if (name.includes('永久')) formData.value.role = 'vip3'
    else if (name.includes('年') || name.includes('年度')) formData.value.role = 'vip2'
    else formData.value.role = 'vip1'
    
    if (!formData.value.membership_started_at) {
      formData.value.membership_started_at = new Date().toISOString()
    }
    
    if (plan.duration_days > 0) {
      const startDate = formData.value.membership_started_at 
        ? new Date(formData.value.membership_started_at)
        : new Date()
      const expiryDate = new Date(startDate)
      expiryDate.setDate(expiryDate.getDate() + plan.duration_days)
      formData.value.membership_expires_at = expiryDate.toISOString()
    } else if (plan.duration_days === -1) {
      formData.value.membership_expires_at = '2099-12-31T23:59:59.000Z'
    } else {
      formData.value.membership_expires_at = null
    }
  } else {
    formData.value.plan_name = ''
    formData.value.role = 'user'
    formData.value.membership_plan_id = null
    formData.value.membership_started_at = null
    formData.value.membership_expires_at = null
  }
}

onMounted(async () => {
  await Promise.all([
    loadUsers(),
    adminStore.fetchMembershipPlans(),
  ])
})
</script>

<template>
  <el-space direction="vertical" fill :size="16" style="width: 100%">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div style="display: flex; align-items: center; justify-content: space-between">
          <span style="font-weight: 600">用户管理</span>
          <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增用户</el-button>
        </div>
      </template>

      <el-space direction="vertical" fill :size="16" style="width: 100%">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-input
              v-model="searchText"
              placeholder="搜索用户名或昵称"
              :prefix-icon="Search"
              clearable
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-col>
          <el-col :span="4">
            <el-select v-model="roleFilter" placeholder="角色筛选" clearable style="width: 100%" @change="handleSearch">
              <el-option
                v-for="option in roleOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-col>
          <el-col :span="4">
            <el-select v-model="statusFilter" placeholder="状态筛选" clearable style="width: 100%" @change="handleSearch">
              <el-option
                v-for="option in statusOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-col>
          <el-col :span="8" style="text-align: right">
            <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
          </el-col>
        </el-row>

        <el-table :data="adminStore.users" stripe v-loading="adminStore.loading">
          <el-table-column label="ID" prop="id" width="80" />
          <el-table-column label="用户名" min-width="140" prop="username" />
          <el-table-column label="昵称" min-width="140" prop="nickname" />
          <el-table-column label="角色" min-width="100">
            <template #default="{ row }">
              <el-tag :type="getRoleType(row.role)" size="small">
                {{ getRoleLabel(row.role) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="会员套餐" min-width="120" prop="plan_name">
            <template #default="{ row }">
              {{ row.plan_name || '-' }}
            </template>
          </el-table-column>
          <el-table-column label="会员到期" min-width="140">
            <template #default="{ row }">
              <el-tag v-if="!row.plan_name && !row.membership_expires_at" type="info" size="small">无会员</el-tag>
              <template v-else>{{ formatMembershipExpiry(row) }}</template>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="100">
            <template #default="{ row }">
              <el-tag :type="getStatusType(row.status)" size="small">
                {{ getStatusLabel(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="160">
            <template #default="{ row }">
              {{ formatDate(row.created_at) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="160" fixed="right">
            <template #default="{ row }">
              <el-button type="primary" size="small" :icon="Edit" link @click="openEditDialog(row)">
                编辑
              </el-button>
              <el-button type="danger" size="small" :icon="Delete" link @click="handleDelete(row)">
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <div style="display:flex; justify-content:flex-end; margin-top:16px">
          <el-pagination
            v-model:current-page="adminStore.usersPage"
            :page-size="adminStore.usersLimit"
            :total="adminStore.usersTotal"
            layout="total, prev, pager, next"
            @current-change="handlePageChange"
          />
        </div>
      </el-space>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form :model="formData" label-width="120px">
        <el-form-item label="用户名" required>
          <el-input
            v-model="formData.username"
            placeholder="3-20位字母、数字或下划线"
            :disabled="!!formData.id"
            maxlength="20"
          />
        </el-form-item>

        <el-form-item label="昵称" required>
          <el-input v-model="formData.nickname" placeholder="请输入昵称" maxlength="80" />
        </el-form-item>

        <el-form-item :label="formData.id ? '新密码' : '密码'" :required="!formData.id">
          <el-input
            v-model="formData.password"
            type="password"
            :placeholder="formData.id ? '留空则不修改密码' : '请输入密码（至少6位）'"
            show-password
            maxlength="50"
          />
        </el-form-item>

        <el-form-item label="角色" required>
          <el-select v-model="formData.role" style="width:100%">
            <el-option label="免费用户" value="user" />
            <el-option label="VIP¹" value="vip1" />
            <el-option label="VIP²" value="vip2" />
            <el-option label="VIP³" value="vip3" />
            <el-option label="管理员" value="admin" />
          </el-select>
        </el-form-item>

        <el-form-item label="状态" required>
          <el-radio-group v-model="formData.status">
            <el-radio value="active">正常</el-radio>
            <el-radio value="inactive">禁用</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="头像">
          <div class="avatar-upload-box">
            <div v-if="formData.avatar_url" class="avatar-upload-box__preview">
              <el-image
                :src="formData.avatar_url"
                :preview-src-list="[formData.avatar_url]"
                fit="cover"
                class="avatar-upload-box__image"
              />
            </div>
            <div class="avatar-upload-box__actions">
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
                v-if="formData.avatar_url"
                type="danger"
                plain
                @click="formData.avatar_url = ''"
              >
                清除
              </el-button>
            </div>
          </div>
        </el-form-item>

        <el-divider content-position="left">会员信息</el-divider>

        <el-form-item label="会员套餐">
          <el-select
            v-model="formData.membership_plan_id"
            placeholder="选择会员套餐"
            clearable
            style="width: 100%"
            @change="handleMembershipPlanChange"
          >
            <el-option
              v-for="plan in membershipPlans"
              :key="plan.id"
              :label="`${plan.name} - ${plan.price_label}`"
              :value="plan.id"
            />
          </el-select>
          <div class="membership-tip">
            清空会员套餐后保存，将取消该用户的会员身份，并同时清空套餐名称、开通时间和到期时间。
          </div>
        </el-form-item>

        <el-form-item label="套餐名称">
          <el-input v-model="formData.plan_name" placeholder="会员套餐显示名称" />
        </el-form-item>

        <el-form-item label="开通时间">
          <el-date-picker
            v-model="formData.membership_started_at"
            type="datetime"
            placeholder="选择开通时间"
            style="width: 100%"
            value-format="YYYY-MM-DDTHH:mm:ss.000Z"
          />
        </el-form-item>

        <el-form-item label="到期时间">
          <el-date-picker
            v-model="formData.membership_expires_at"
            type="datetime"
            placeholder="选择到期时间（留空表示永久）"
            style="width: 100%"
            value-format="YYYY-MM-DDTHH:mm:ss.000Z"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ formData.id ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>
  </el-space>
</template>

<style scoped>
.admin-panel :deep(.el-card__header) {
  padding: 16px 20px;
  border-bottom: 1px solid var(--el-border-color-light);
}

.avatar-upload-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.avatar-upload-box__preview {
  width: 96px;
}

.avatar-upload-box__image {
  width: 96px;
  height: 96px;
  border-radius: 14px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.avatar-upload-box__actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.membership-tip {
  margin-top: 8px;
  color: #909399;
  font-size: 12px;
  line-height: 1.6;
}
</style>
