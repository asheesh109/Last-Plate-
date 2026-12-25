import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
export default [
  { ignores: ["dist/**", "test-results/**", "coverage/**", ".local/**"] },
  ...ts.configs.recommended,
  {
    files: ["**/*.tsx"],
    plugins: { hooks },
    rules: {
      "hooks/rules-of-hooks": "error",
      "hooks/exhaustive-deps": "error",
    },
  },
];
