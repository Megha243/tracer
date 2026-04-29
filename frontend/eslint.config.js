import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      // This codebase uses effects to drive simple request-state flags.
      // Keep the rule on in the future if you refactor pages away from that pattern.
      'react-hooks/set-state-in-effect': 'off',
    },
    rules: {
      // This codebase uses effects to drive simple request-state flags.
      // Keep the rule on in the future if you refactor pages away from that pattern.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
