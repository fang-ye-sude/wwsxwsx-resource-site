<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Headset } from '@element-plus/icons-vue'
import { useAdminStore } from '../stores/admin'
import { apiRequest } from '../services/http'

const adminStore = useAdminStore()
const loading = ref(false)
const saving = ref(false)
const contactText = ref('扫描此二维码联系客服')
const qrCodeUrl = ref('')
const techText = ref('如果出现技术问题请联系此客服')
const techQrCodeUrl = ref('')
const qrUploading = ref(0)

async function loadData() {
  loading.value = true
  try {
    const data = await apiRequest('/api/admin/settings')
    contactText.value = data.cs_contact_text || '扫描此二维码联系客服'
    qrCodeUrl.value = data.cs_qr_code_url || ''
    techText.value = data.cs_tech_text || '如果出现技术问题请联系此客服'
    techQrCodeUrl.value = data.cs_tech_qr_code_url || ''
    await adminStore.fetchMembershipPlans()
  } catch (e) {
    // ignore
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  saving.value = true
  try {
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: {
        cs_contact_text: contactText.value.trim(),
        cs_qr_code_url: qrCodeUrl.value.trim(),
        cs_tech_text: techText.value.trim(),
        cs_tech_qr_code_url: techQrCodeUrl.value.trim(),
      },
    })
    ElMessage.success('客服设置已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function handleQrUpload(e, target) {
  const file = e.target?.files?.[0]
  if (!file) return
  const form = new FormData()
  form.append('file', file)
  qrUploading.value = target
  try {
    const resp = await fetch('/api/admin/upload', { method: 'POST', credentials: 'include', body: form })
    const payload = await resp.json()
    if (!resp.ok || !payload.ok) throw new Error(payload.message || '上传失败')
    if (target === 1) qrCodeUrl.value = payload.url
    else techQrCodeUrl.value = payload.url
    ElMessage.success('二维码上传成功')
  } catch (error) {
    ElMessage.error(error.message || '上传失败')
  } finally {
    qrUploading.value = 0
  }
}

onMounted(loadData)
</script>

<template>
  <div class="cs-container">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <h3><el-icon style="margin-right:8px"><Headset /></el-icon>客服中心</h3>
          <p class="header-desc">设置前台客服二维码与提示文字</p>
        </div>
      </template>

      <el-form v-loading="loading" label-position="top" style="max-width:600px">
        <el-form-item label="普通客服 —— 提示文字">
          <el-input v-model="contactText" placeholder="例如：扫描此二维码联系客服" />
        </el-form-item>

        <el-form-item label="普通客服 —— 二维码">
          <div style="margin-bottom:8px">
            <img v-if="qrCodeUrl" :src="qrCodeUrl" style="max-width:200px; border-radius:8px; display:block; margin-bottom:8px" />
            <el-input v-model="qrCodeUrl" placeholder="粘贴二维码图片地址，或点击下方上传" />
          </div>
          <input ref="qr1" type="file" accept="image/*" style="display:none" @change="handleQrUpload($event, 1)" />
          <el-button :loading="qrUploading === 1" @click="$refs.qr1.click()">上传二维码</el-button>
        </el-form-item>

        <el-divider />

        <el-form-item label="技术支持 —— 提示文字">
          <el-input v-model="techText" placeholder="例如：如果出现技术问题请联系此客服" />
        </el-form-item>

        <el-form-item label="技术支持 —— 二维码">
          <div style="margin-bottom:8px">
            <img v-if="techQrCodeUrl" :src="techQrCodeUrl" style="max-width:200px; border-radius:8px; display:block; margin-bottom:8px" />
            <el-input v-model="techQrCodeUrl" placeholder="粘贴二维码图片地址，或点击下方上传" />
          </div>
          <input ref="qr2" type="file" accept="image/*" style="display:none" @change="handleQrUpload($event, 2)" />
          <el-button :loading="qrUploading === 2" @click="$refs.qr2.click()">上传二维码</el-button>
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :loading="saving" @click="handleSave">
            保存设置
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<style scoped>
.cs-container { max-width: 800px; }
.card-header h3 { margin: 0; display: flex; align-items: center; font-size: 18px; color: var(--text-primary); }
.header-desc { margin: 4px 0 0; color: var(--text-secondary); font-size: 14px; }
</style>
