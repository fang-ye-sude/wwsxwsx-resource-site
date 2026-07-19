import pluginVue from 'eslint-plugin-vue'
import vuePrettierConfig from '@vue/eslint-config-prettier'

export default [
  ...pluginVue.configs['flat/essential'],
  vuePrettierConfig,
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/no-v-html': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      'prettier/prettier': ['warn', { semi: false, singleQuote: true }],
    },
    ignores: ['dist/**', 'node_modules/**', '*.config.js'],
  },
]
