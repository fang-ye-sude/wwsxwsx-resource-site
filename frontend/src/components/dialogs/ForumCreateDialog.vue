<script setup>
import { ref, watch } from 'vue'
import {
  ElDialog, ElForm, ElFormItem, ElInput, ElSelect, ElOption,
  ElButton, ElIcon, ElText, ElAlert
} from 'element-plus'
import { Promotion, CircleClose } from '@element-plus/icons-vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])

const formRef = ref(null)
const form = ref({ title: '', content: '', category_id: '' })

const rules = {
  title: [{ required: true, message: '请输入帖子标题', trigger: 'blur' }],
  category_id: [{ required: true, message: '请选择所属版块', trigger: 'change' }],
  content: [{ required: true, message: '请输入帖子内容', trigger: 'blur' }],
}

watch(() => props.visible, (val) => {
  if (val) {
    form.value = {
      title: '',
      content: '',
      category_id: props.categories[0]?.id || '',
    }
    formRef.value?.clearValidate()
  }
})

function handleSubmit() {
  formRef.value?.validate((valid) => {
    if (valid) emit('submit', { ...form.value })
  })
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="发布新帖"
    width="600px"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    destroy-on-close
    @close="emit('close')"
  >
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      style="margin-bottom: 16px;"
    >
      <template #title>发布须知</template>
      请确保发布内容合法合规，不得包含违法、侵权、诈骗、色情、暴力、诽谤等信息。若发布违规内容，平台将依法追究相关责任。
    </el-alert>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      :disabled="submitting"
    >
      <el-form-item label="帖子标题" prop="title">
        <el-input
          v-model="form.title"
          placeholder="请输入一个简洁明了的标题"
          maxlength="100"
          show-word-limit
          clearable
        />
      </el-form-item>

      <el-form-item label="所属版块" prop="category_id">
        <el-select v-model="form.category_id" placeholder="请选择版块" style="width: 100%;">
          <el-option
            v-for="cat in categories"
            :key="cat.id"
            :label="cat.name"
            :value="cat.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="帖子内容" prop="content">
        <el-input
          v-model="form.content"
          type="textarea"
          :rows="8"
          placeholder="请详细描述你的问题、经验或观点，便于大家理解和回复..."
          maxlength="5000"
          show-word-limit
          resize="none"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-text size="small" type="info" style="flex: 1;">帖子提交后需后台审核，通过后才会公开展示。</el-text>
        <el-button :icon="CircleClose" @click="emit('close')" :disabled="submitting">取消</el-button>
        <el-button
          type="primary"
          :icon="Promotion"
          :loading="submitting"
          @click="handleSubmit"
        >
          {{ submitting ? '发布中...' : '发布帖子' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.dialog-footer {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
