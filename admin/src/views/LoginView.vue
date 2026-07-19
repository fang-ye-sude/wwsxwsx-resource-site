<script setup>
import { reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock, Key } from '@element-plus/icons-vue'

import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const form = reactive({
  username: '',
  password: '',
})

const loading = reactive({
  submit: false,
})

async function submit() {
  loading.submit = true

  try {
    await authStore.login(form)
    ElMessage.success('登录成功')
    router.push(route.query.redirect || '/dashboard')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    loading.submit = false
  }
}
</script>

<template>
  <div class="login-screen">
    <div class="login-container">
      <el-card class="login-card admin-panel" shadow="hover">
        <div class="login-header">
          <div class="logo-section">
            <div class="logo">
              <span>集</span>
            </div>
            <div class="title-section">
              <h1 class="login-title">集趣资源站</h1>
              <p class="login-subtitle">后台管理系统</p>
            </div>
          </div>
          <el-tag class="access-tag" type="primary" effect="light">
            <el-icon><Key /></el-icon>
            管理员登录
          </el-tag>
        </div>

        <el-form 
          ref="loginForm" 
          :model="form" 
          label-position="top" 
          class="login-form" 
          @submit.prevent="submit"
        >
          <el-form-item label="用户名" prop="username">
            <el-input 
              v-model="form.username" 
              :prefix-icon="User"
              placeholder="请输入管理员用户名"
              size="large"
              clearable
            />
          </el-form-item>
          
          <el-form-item label="密码" prop="password">
            <el-input 
              v-model="form.password" 
              :prefix-icon="Lock"
              type="password" 
              show-password 
              placeholder="请输入管理员密码"
              size="large"
              @keyup.enter="submit"
            />
          </el-form-item>
          
          <el-button 
            :loading="loading.submit" 
            type="primary" 
            size="large" 
            class="login-button"
            @click="submit"
          >
            <span v-if="!loading.submit">立即登录</span>
            <span v-else>登录中...</span>
          </el-button>
        </el-form>

        <div class="login-footer">
          <el-text class="footer-text">
            基于 Vue 3 + Element Plus 构建的现代化后台管理系统
          </el-text>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.login-screen {
  min-height: 100vh;
  background: linear-gradient(135deg, var(--primary-color) 0%, var(--primary-dark) 50%, #1e293b 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.login-container {
  width: 100%;
  max-width: 450px;
}

.login-card {
  padding: 40px;
  border-radius: var(--radius-xl);
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
}

.login-header {
  text-align: center;
  margin-bottom: 32px;
}

.logo-section {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-bottom: 20px;
}

.logo {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, var(--primary-color), var(--primary-dark));
  border-radius: var(--radius-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: 700;
  font-size: 24px;
  box-shadow: 0 8px 16px rgba(99, 102, 241, 0.3);
}

.title-section {
  text-align: left;
}

.login-title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.2;
}

.login-subtitle {
  margin: 4px 0 0;
  font-size: 16px;
  color: var(--text-secondary);
  font-weight: 500;
}

.access-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 20px;
  font-weight: 500;
}

.login-form {
  margin-bottom: 24px;
}

.login-form .el-form-item {
  margin-bottom: 20px;
}

.login-form .el-form-item__label {
  font-weight: 600;
  color: var(--text-primary);
  padding-bottom: 8px;
}

.login-button {
  width: 100%;
  height: 48px;
  font-size: 16px;
  font-weight: 600;
  border-radius: var(--radius-md);
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
  transition: all 0.3s ease;
}

.login-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.4);
}

.login-footer {
  text-align: center;
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--border-light);
}

.footer-text {
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.5;
}

@media (max-width: 480px) {
  .login-card {
    padding: 32px 24px;
  }
  
  .logo-section {
    flex-direction: column;
    gap: 12px;
  }
  
  .title-section {
    text-align: center;
  }
  
  .login-title {
    font-size: 24px;
  }
}
</style>
