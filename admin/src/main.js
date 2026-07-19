import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import 'element-plus/dist/index.css'

import App from './App.vue'
import router from './router'
import { pinia } from './stores'
import './styles.css'

const app = createApp(App)

app.use(pinia)
app.use(router)
app.use(ElementPlus, {
  size: 'small',
  locale: zhCn,
})

app.mount('#app')
