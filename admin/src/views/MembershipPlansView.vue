<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Edit, Delete, Star } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()

const dialogVisible = ref(false)
const saving = ref(false)
const currentId = ref('')
const formState = reactive({
  id: '',
  name: '',
  badge: '',
  price_label: '',
  price_amount: 0,
  duration_days: 30,
  description: '',
  features_text: '',
  recommended: false,
  sort_order: 0,
  daily_external_link_limit: 0,
})
const unlimitedDuration = ref(false)
const unlimitedLinkLimit = ref(false)

function resetForm(plan = null) {
  const durDays = Number(plan?.duration_days || 30)
  const linkLimit = Number(plan?.daily_external_link_limit || 0)
  formState.id = plan?.id || ''
  formState.name = plan?.name || ''
  formState.badge = plan?.badge || ''
  formState.price_label = plan?.price_label || ''
  formState.price_amount = Number(plan?.price_amount || 0)
  formState.duration_days = durDays <= 0 ? 0 : durDays
  formState.description = plan?.description || ''
  formState.features_text = Array.isArray(plan?.features) ? plan.features.join('\n') : ''
  formState.recommended = Boolean(plan?.recommended)
  formState.sort_order = Number(plan?.sort_order || 0)
  formState.daily_external_link_limit = linkLimit <= 0 ? 0 : linkLimit
  unlimitedDuration.value = durDays === -1
  unlimitedLinkLimit.value = linkLimit === -1
  currentId.value = plan?.id || ''
}

async function loadData() {
  await adminStore.fetchMembershipPlans()
}

function openCreate() {
  resetForm()
  dialogVisible.value = true
}

function openEdit(plan) {
  resetForm(plan)
  dialogVisible.value = true
}

async function handleSave() {
  if (!formState.name.trim()) {
    ElMessage.warning('请输入会员等级名称')
    return
  }

  if (!formState.price_label.trim()) {
    ElMessage.warning('请输入价格展示文案')
    return
  }

  if (Number(formState.price_amount) <= 0) {
    ElMessage.warning('请填写大于 0 的支付金额')
    return
  }

  if (!unlimitedDuration.value && Number(formState.duration_days) <= 0) {
    ElMessage.warning('请填写大于 0 的会员有效天数')
    return
  }

  if (!formState.features_text.trim()) {
    ElMessage.warning('请至少填写一条会员权益')
    return
  }

  if (!unlimitedLinkLimit.value && Number(formState.daily_external_link_limit) < 0) {
    ElMessage.warning('每日免费查看外链次数不能小于 0')
    return
  }

  saving.value = true

  try {
    await adminStore.saveMembershipPlan(
      {
        id: formState.id.trim(),
        name: formState.name.trim(),
        badge: formState.badge.trim(),
        price_label: formState.price_label.trim(),
        price_amount: Number(formState.price_amount || 0),
        duration_days: unlimitedDuration.value ? -1 : Number(formState.duration_days || 0),
        description: formState.description.trim(),
        features: formState.features_text,
        recommended: formState.recommended,
        sort_order: formState.sort_order,
        daily_external_link_limit: unlimitedLinkLimit.value ? -1 : Number(formState.daily_external_link_limit || 0),
      },
      currentId.value,
    )

    ElMessage.success('会员等级已保存')
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(error.message || '会员等级保存失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete(plan) {
  try {
    await ElMessageBox.confirm(`确认删除“${plan.name}”吗？`, '删除确认', {
      type: 'warning',
    })

    await adminStore.deleteMembershipPlan(plan.id)
    ElMessage.success('会员等级已删除')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '会员等级删除失败')
    }
  }
}

function getFeatureCount(plan) {
  return Array.isArray(plan.features) ? plan.features.length : 0
}

onMounted(loadData)
</script>

<template>
  <div class="membership-plans-container">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-info">
            <h3 class="header-title">
              <el-icon style="margin-right: 8px;"><Star /></el-icon>
              会员等级
            </h3>
            <p class="header-description">
              维护前台会员中心可开通的等级、展示文案、会员权益以及每日免费查看外链次数。
            </p>
          </div>
          <div class="header-actions">
            <el-button type="primary" :icon="Plus" @click="openCreate">
              新增等级
            </el-button>
          </div>
        </div>
      </template>

      <div class="table-toolbar">
        <div class="helper-text">当前共 {{ adminStore.membershipPlans.length }} 个会员等级</div>
      </div>

      <el-table v-if="adminStore.membershipPlans.length" :data="adminStore.membershipPlans" style="width: 100%" table-layout="fixed">
        <el-table-column label="等级名称" min-width="180">
          <template #default="{ row }">
            <div class="plan-cell">
              <el-tag :type="row.recommended ? 'warning' : 'info'" round size="small">
                {{ row.badge }}
              </el-tag>
              <div class="plan-cell__main">
                <strong class="plan-cell__name">{{ row.name }}</strong>
                <span v-if="row.description" class="plan-cell__description">{{ row.description }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="方案 ID" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag type="info" effect="plain" size="small">{{ row.id }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="价格文案" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="plan-price">{{ row.price_label }}</span>
          </template>
        </el-table-column>

        <el-table-column label="每日外链次数" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.daily_external_link_limit === -1 ? '无限次/日' : `${row.daily_external_link_limit || 0} 次/日` }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="权益数" width="70" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ getFeatureCount(row) }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="推荐" width="60" align="center">
          <template #default="{ row }">
            <el-tag :type="row.recommended ? 'warning' : 'info'" size="small" round>
              {{ row.recommended ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="排序" width="60" align="center" prop="sort_order" />

        <el-table-column label="权益预览" min-width="200">
          <template #default="{ row }">
            <div class="plan-features">
              <el-tag v-for="feature in row.features.slice(0, 2)" :key="feature" size="small" effect="plain">
                {{ feature }}
              </el-tag>
              <el-tag v-if="row.features.length > 2" size="small" effect="plain" type="info">
                +{{ row.features.length - 2 }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button link type="primary" size="small" :icon="Edit" @click="openEdit(row)">
                编辑
              </el-button>
              <el-button link type="danger" size="small" :icon="Delete" @click="handleDelete(row)">
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-else description="暂无会员等级数据" />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="currentId ? '编辑会员等级' : '新增会员等级'"
      width="720px"
      :close-on-click-modal="false"
    >
      <el-form label-position="top">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="等级名称" required>
              <el-input v-model="formState.name" placeholder="例如：季度会员" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="方案 ID">
              <el-input v-model="formState.id" placeholder="例如：quarterly，留空则自动生成" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item label="徽标文案">
              <el-input v-model="formState.badge" placeholder="例如：季度" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="价格文案" required>
              <el-input v-model="formState.price_label" placeholder="例如：¥49 / 90天" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="排序值">
              <el-input-number v-model="formState.sort_order" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="每日免费查看外链次数">
              <div class="helper-text" style="margin-bottom: 6px;">支付金额（元）</div>
              <el-input-number
                v-model="formState.price_amount"
                :min="0.01"
                :step="0.01"
                :precision="2"
                style="width: 100%; margin-bottom: 12px;"
              />
              <div class="helper-text" style="margin-bottom: 6px;">有效天数</div>
              <el-row align="middle" :gutter="8" style="margin-bottom: 12px;">
                <el-col :span="16">
                  <el-input-number
                    v-model="formState.duration_days"
                    :min="1"
                    :max="999"
                    :disabled="unlimitedDuration"
                    style="width: 100%;"
                  />
                </el-col>
                <el-col :span="8">
                  <el-checkbox v-model="unlimitedDuration">无限</el-checkbox>
                </el-col>
              </el-row>
              <div class="helper-text" style="margin-bottom: 6px;">每日免费查看外链次数</div>
              <el-row align="middle" :gutter="8">
                <el-col :span="16">
                  <el-input-number
                    v-model="formState.daily_external_link_limit"
                    :min="0"
                    :max="999"
                    :disabled="unlimitedLinkLimit"
                    style="width: 100%;"
                  />
                </el-col>
                <el-col :span="8">
                  <el-checkbox v-model="unlimitedLinkLimit">无限</el-checkbox>
                </el-col>
              </el-row>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="推荐等级">
              <el-switch v-model="formState.recommended" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="等级说明">
          <el-input
            v-model="formState.description"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="一句话说明这个等级适合哪些用户"
          />
        </el-form-item>

        <el-form-item label="会员权益" required>
          <el-input
            v-model="formState.features_text"
            type="textarea"
            :autosize="{ minRows: 5, maxRows: 10 }"
            placeholder="每行填写一条权益，例如：&#10;解锁会员专享资源&#10;每日免费查看 20 次外链"
          />
        </el-form-item>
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
.membership-plans-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.header-info {
  flex: 1;
}

.header-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  align-items: center;
}

.header-description {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.5;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.plan-cell {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.plan-cell__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.plan-cell__name {
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
}

.plan-cell__description {
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.plan-price {
  color: var(--text-primary);
  font-weight: 600;
}

.plan-features {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.table-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
