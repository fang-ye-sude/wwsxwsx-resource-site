import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import DOMPurify from 'dompurify'
import type { DirectiveBinding } from 'vue'
import './style.css'
import './style-enhancements.css'
import App from './App.vue'
import router from './router'

const ALLOWED_TAGS = [
  's', 'br', 'p', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'img', 'blockquote', 'pre', 'code',
  'span', 'div', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
]
const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'class', 'target']

function sanitizeHTML(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR })
}

const app = createApp(App)
const pinia = createPinia()

// 全局 XSS 防护：v-safe-html 指令
app.directive('safe-html', {
  updated(el: HTMLElement, binding: DirectiveBinding) {
    if (binding.value !== binding.oldValue) {
      el.innerHTML = sanitizeHTML(String(binding.value))
    }
  },
  mounted(el: HTMLElement, binding: DirectiveBinding) {
    el.innerHTML = sanitizeHTML(String(binding.value))
  },
})

app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn }).mount('#app')
