// Build the web bundle with Bun + Tailwind plugin.
// bun add bun-plugin-tailwind react react-dom lucide-react  (see README)
import tailwindPlugin from "bun-plugin-tailwind";
const result = await Bun.build({
  entrypoints: ["./index.html"],
  outdir: "./dist",
  minify: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  naming: { asset: "assets/[name]-[hash].[ext]", chunk: "assets/[name]-[hash].[ext]", entry: "[name].[ext]" },
  plugins: [tailwindPlugin],
});
if (!result.success) { for (const log of result.logs) console.error(log); process.exit(1); }
console.log(result.outputs.map(o=>o.path).join("\n"));
