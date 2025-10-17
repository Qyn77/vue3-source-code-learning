# runtime-dom 渲染时 class/style/事件未生效问题排查与修复

- **时间**: 2025-10-17
- **范围**: `packages/runtime-dom/`
- **相关文件**:
  - `packages/runtime-dom/src/index.ts`
  - `packages/runtime-dom/src/patchProp.ts`
  - `packages/runtime-dom/src/modules/patchEvent.ts`
  - `packages/runtime-dom/src/nodeOps.ts`
  - `packages/runtime-dom/dist/runtime-dom.js`
  - `packages/runtime-dom/dist/index.html`

## 现象
- 使用 `h('h1', { class: 'title', style: { color: 'red' }, onClick: () => alert('hello') }, 'handsome jw')` 创建的 VNode，在渲染时：
  - `class` 未应用
  - `style` 未应用
  - 点击事件未触发
- 控制台打印的 VNode（`ele`）中可以看到 `props` 都在，但 DOM 上没有效果。

## 根因
- **[合并顺序导致 patchProp 被覆盖]**
  - 代码：`packages/runtime-dom/src/index.ts`
  - 原先写法：`const rendererOptions = Object.assign({ patchProp }, nodeOps)`
  - `nodeOps` 内含一个空实现的 `patchProp`（`packages/runtime-dom/src/nodeOps.ts`），`Object.assign` 合并时后者的同名键会覆盖前者，最终导致生效的是空实现，属性与事件不会被打补丁。

- **[事件识别与调用参数问题]**
  - 代码：`packages/runtime-dom/src/patchProp.ts`
  - 原始问题点：事件识别正则和传参错误（曾使用 `name` 而非 `key`）。
  - 影响：事件分支可能匹配不到，或传参错误导致后续 `patchEvent` 无法绑定。

- **[事件绑定逻辑缺陷]**
  - 代码：`packages/runtime-dom/src/modules/patchEvent.ts`
  - 原始问题点：当不存在旧 invoker 时却执行 `exisitingInvokers.value = nextValue`，会访问 `undefined.value`；另外换绑/解绑流程与 add/removeListener 的时机不严谨。
  - 影响：首次绑定失败、换绑/解绑异常，事件无法正确响应。

## 修复方案
- **[修复合并顺序] `packages/runtime-dom/src/index.ts`**
  - 修改为：
    ```ts
    const rendererOptions = Object.assign({}, nodeOps, { patchProp });
    ```
  - 目的：确保自定义的 `patchProp` 覆盖 `nodeOps.patchProp` 的空实现。

- **[统一事件识别与传参] `packages/runtime-dom/src/patchProp.ts`**
  - 逻辑：
    ```ts
    if (key === 'class') { /* patchClass */ }
    else if (key === 'style') { /* patchStyle */ }
    else if (/^on[^a-z]/.test(key)) { return patchEvent(el, key, nextValue) }
    else { /* patchAttribute */ }
    ```
  - 可选优化：正则可改为更直观的 `/^on[A-Z]/`，功能等价但可读性更好。

- **[标准 invoker 模式的事件绑定] `packages/runtime-dom/src/modules/patchEvent.ts`**
  - 目标：
    - 已有监听 + 新函数 -> 仅更新 `invoker.value`
    - 无监听 + 新函数 -> 创建 `invoker` 并 `addEventListener`
    - 传入空 + 有监听 -> `removeEventListener` 并清理缓存
  - 参考实现：
    ```ts
    export function patchEvent(el, name, nextValue) {
      const invokers = el._vei || (el._vei = {})
      const eventName = name.slice(2).toLowerCase()
      const existingInvoker = invokers[name]

      if (nextValue && existingInvoker) {
        existingInvoker.value = nextValue
        return
      }
      if (nextValue) {
        const invoker = (invokers[name] = createInvoker(nextValue))
        el.addEventListener(eventName, invoker)
        return
      }
      if (!nextValue && existingInvoker) {
        el.removeEventListener(eventName, existingInvoker)
        invokers[name] = undefined as any
      }
    }
    ```

## 验证步骤
- `packages/runtime-dom/dist/index.html` 中：
  ```js
  import { createRenderer, h } from '/node_modules/@vue/runtime-dom/dist/runtime-dom.esm-browser.js'
  import { rendererOptions } from './runtime-dom.js'

  const app = document.querySelector('#app')
  const ele = h('h1', { class: 'title', style: { color: 'red' }, onClick: () => alert('hello') }, 'handsome jw')

  const renderer = createRenderer(rendererOptions)
  renderer.render(ele, app)
  ```
- 强制刷新页面（Ctrl+Shift+R）。
- 预期结果：
  - 文本渲染正常。
  - 字体颜色为红色。
  - 类名包含 `title`。
  - 点击触发 `alert('hello')`。

## 踩坑总结
- **[合并顺序很关键]**：`Object.assign` 后面的对象会覆盖前面的同名键。为确保自定义逻辑生效，使用 `Object.assign({}, nodeOps, { patchProp })`。
- **[事件识别约定]**：自定义渲染器中通常约定事件 props 为 `onXxx`（X 为大写），如 `onClick`。小写 `onclick` 不会命中 `/^on[A-Z]/`。
- **[invoker 模式的优势]**：
  - 事件换绑仅需更新函数引用，无需反复 remove/add。
  - 便于统一缓存与解绑，减少重复监听与内存泄漏风险。

## 附：关键代码引用
- `packages/runtime-dom/src/index.ts`
- `packages/runtime-dom/src/patchProp.ts`
- `packages/runtime-dom/src/modules/patchEvent.ts`
- `packages/runtime-dom/src/nodeOps.ts`
- `packages/runtime-dom/dist/runtime-dom.js`
