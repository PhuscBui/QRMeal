import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import pluginQuery from "@tanstack/eslint-plugin-query";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  ...pluginQuery.configs["flat/recommended"],
];

export default eslintConfig;
