import tseslint from "typescript-eslint";
export default [{ ignores: ["node_modules/**", "dist/**", "coverage/**", "client/public/**", "test-results/**", "playwright-report/**"] }, {
  files: ["client/src/**/*.{ts,tsx}", "server/**/*.ts", "shared/**/*.ts"],
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } } },
  rules: { "no-debugger": "error", "no-duplicate-case": "error", "no-unreachable": "error", "constructor-super": "error", "valid-typeof": "error", "use-isnan": "error", "eqeqeq": ["error", "always", { null: "ignore" }] },
}];
