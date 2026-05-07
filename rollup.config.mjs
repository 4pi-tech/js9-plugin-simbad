import typescript from "@rollup/plugin-typescript";

/**
 * The plugin must be a self-registering UMD/IIFE: at load time it calls
 * `JS9.RegisterPlugin(...)` against the JS9 global already attached to
 * `window`. There are no external imports at runtime, so a single bundle
 * with no externals is the right shape.
 */
export default {
  input: "src/index.ts",
  output: {
    file: "dist/plugin.js",
    format: "iife",
    name: "JS9PluginSimbad",
    sourcemap: false
  },
  plugins: [
    typescript({
      tsconfig: "./tsconfig.json",
      declaration: true,
      declarationDir: "dist",
      rootDir: "src"
    })
  ]
};
