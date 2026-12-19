import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [{ ignores: ["prototype/**", ".next/**", "next-env.d.ts", ".verification/**"] }, ...compat.extends("next/core-web-vitals", "next/typescript"),
  { files: ["scripts/check-*.js"], languageOptions: { sourceType: "commonjs" }, rules: { "@typescript-eslint/no-require-imports": "off" } }];
export default config;
