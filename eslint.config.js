import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import solid from 'eslint-plugin-solid/configs/v2'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'coverage',
      'playwright-report',
      'test-results',
      'bench-results',
      'src-tauri',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ...solid,
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ...jsxA11y.flatConfigs.recommended,
    settings: {
      'jsx-a11y': {
        attributes: {
          for: ['htmlFor', 'for'],
        },
      },
    },
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // 独自の論理フォーカス／キーボード操作体系および範囲選択を伴うカードクリック等を阻害しないため、
      // イベント・キーボードハンドラ強制系ルールは対象外とする（docs/ui_semantics_conventions.md 第8章）
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': 'off',
    },
  },
  // レイヤ分離: ドメイン・永続化・BYOS 層から SolidJS や UI 層への依存を禁止
  {
    files: [
      'src/domain/**/*.{ts,tsx}',
      'src/repositories/**/*.{ts,tsx}',
      'src/byos/**/*.{ts,tsx}',
      'src/storage/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['solid-js', 'solid-js/*', '@solidjs/web', '@solidjs/*'],
              message:
                'Pure TS layers must not depend on solid-js or @solidjs/* (see AGENTS.md).',
            },
            {
              group: [
                '**/components',
                '**/components/*',
                '**/stores',
                '**/stores/*',
                '**/hooks',
                '**/hooks/*',
              ],
              message:
                'Pure TS layers must not import UI components, stores, or hooks (see AGENTS.md).',
            },
          ],
        },
      ],
    },
  },
  // セキュリティ・SolidJS 属性・テーマ変数生参照の自動検査
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'AssignmentExpression[left.type="MemberExpression"][left.property.name=/^(innerHTML|outerHTML)$/]',
          message:
            'Avoid direct innerHTML/outerHTML assignment. Render through MarkdownRenderer or JSX.',
        },
        {
          selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
          message: 'Avoid dangerouslySetInnerHTML.',
        },
        {
          selector: 'JSXAttribute[name.name="className"]',
          message: 'Use `class` instead of `className` in SolidJS JSX.',
        },
        {
          selector: 'Literal[value=/\\[var\\(--th-/]',
          message:
            'Avoid raw `[var(--th-*)]` utility classes. Use `@theme` token classes instead.',
        },
        {
          selector: 'TemplateElement[value.raw=/\\[var\\(--th-/]',
          message:
            'Avoid raw `[var(--th-*)]` utility classes. Use `@theme` token classes instead.',
        },
      ],
    },
  },
  // E2E テストの class / DOM 構造依存セレクタを警告
  {
    files: ['e2e/**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector:
            'CallExpression[callee.property.name="locator"] > Literal[value=/^\\.|^>\\s*div|\\bdiv\\.grid\\b/]',
          message:
            'Prefer ARIA/role/label or `data-*` selectors over class or DOM structure locators (see docs/ui_semantics_conventions.md).',
        },
      ],
    },
  },
  eslintConfigPrettier,
)
