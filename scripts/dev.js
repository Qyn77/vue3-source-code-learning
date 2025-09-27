// 这个文件会帮我们打包packages下的模块，最终打包出js文件
// node  dev.js （要打包的铭名字 -f 打包的格式） === argv.slice(2)

import minimist from "minimist";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import esbuild from "esbuild";

// node 中的命令行参数通过processs.argv获取
const args = minimist(process.argv.slice(2));

// esm 使用commonjs变量
const __filename = fileURLToPath(import.meta.url); // 获取当前文件的绝对路径
const __dirname = dirname(__filename); // 获取当前文件的绝对路径
const require = createRequire(import.meta.url); // 创建一个require函数，用于加载模块
const target = args._[0]; // 打包哪个项目
const format = args.f; // 打包后的模块化规范

// 入口文件，根据命令行提供的路径来进行解析
const entry = resolve(__dirname, `../packages/${target}/src/index.ts`); // 获取要打包的入口文件
const pkg = require(`../packages/${target}/package.json`);

// 根据需要进行打包
esbuild
  .context({
    entryPoints: [entry], // 入口
    outfile: resolve(__dirname, `../packages/${target}/dist/${target}.js`), // 出口
    bundle: true, // reactivity -> shared 会打包到一起
    platform: "browser", // 打包后给浏览器使用
    sourcemap: true, // 可以调试源代码
    format, // cjs,esm,iife
    globalName: pkg.buildOpitions?.name,
  })
  .then((ctx) => {
    console.log("start dev");

    return ctx.watch(); // 监控入口文件继续进行打包处理
  });
