# runtime-dom 实现思路梳理

- **范围**: `packages/runtime-dom/`
- **目标**: 提供 DOM 平台相关的节点操作（nodeOps）与属性打补丁（patchProp）能力，并导出 `rendererOptions` 供渲染器使用。
- **核心输出**: `rendererOptions`

## 目录结构
- **`packages/runtime-dom/src/index.ts`**
  - 汇总并导出 `rendererOptions`。
  - 合并顺序：`Object.assign({}, nodeOps, { patchProp })`，确保自定义 `patchProp` 覆盖 `nodeOps` 中的空实现。
- **`packages/runtime-dom/src/nodeOps.ts`**
  - 提供平台相关的节点增删改查：
    - `insert(el, parent, anchor)`：基于 `parent.insertBefore` 插入。
    - `remove(el)`：从父节点移除。
    - `createElement(type)`：创建元素节点。
    - `createText(text)` / `setText(el, text)`：文本节点相关。
    - `setElementText(el, text)`：设置元素文本。
    - `parentNode(el)` / `nextSibling(el)`：查询父节点与兄弟节点。
    - `patchProp(...)`：此处为空实现，仅为占位，真正逻辑由合并后的 `patchProp` 提供。
- **`packages/runtime-dom/src/patchProp.ts`**
  - 属性打补丁的分发层：根据 `key` 分流到不同模块。
    - `key === 'class'` → `patchClass`
    - `key === 'style'` → `patchStyle`
    - `key` 是事件（如 `onClick`）→ `patchEvent`
    - 其他 → `patchAttribute`
  - 注意：事件识别正则通常使用 `/^on[A-Z]/`（或你当前的 `/^on[^a-z]/`），约定事件名为驼峰 `onXxx`。
- **`packages/runtime-dom/src/modules/patchClass.ts`**
  - 处理 `class`：
    - `value == null` → `removeAttribute('class')`
    - 否则 → `setAttribute('class', value)`
- **`packages/runtime-dom/src/modules/patchStyle.ts`**
  - 处理内联样式对象：
    - 遍历 `nextValue` 赋值到 `el.style[key]`。
    - 遍历 `prevValue`，若键在 `nextValue` 中不存在则置空，保证样式删除生效。
- **`packages/runtime-dom/src/modules/patchAttr.ts`**
  - 普通属性：
    - `value == null` → `removeAttribute(key)`
    - 否则 → `setAttribute(key, value)`
- **`packages/runtime-dom/src/modules/patchEvent.ts`**
  - 事件绑定采用 invoker 缓存策略（`el._vei`）：
    - 事件名转换：`name.slice(2).toLowerCase()`（`onClick` → `click`）。
    - 若已存在 invoker 且传入新函数 → 仅更新 `invoker.value`（换绑不重复 add）。
    - 若不存在 invoker 且传入新函数 → 创建 invoker 并 `addEventListener`。
    - 若传入空且存在 invoker → `removeEventListener` 并清理缓存。
  - 优势：换绑高效、解绑可靠、避免重复监听和内存泄漏。

## 核心组合：rendererOptions
- 文件：`packages/runtime-dom/src/index.ts`
- 实现：
```ts
import { nodeOps } from './nodeOps'
import patchProp from './patchProp'

const rendererOptions = Object.assign({}, nodeOps, { patchProp })
export { rendererOptions }
```
- 说明：
  - 将平台节点操作（`nodeOps`）与属性打补丁（`patchProp`）合并，作为渲染器在平台侧的能力注入点。
  - 合并顺序很关键：后者覆盖前者，避免被 `nodeOps.patchProp` 的空实现吞掉。

## 使用方式（示例）
- 在演示页面 `packages/runtime-dom/dist/index.html`：
```js
import { createRenderer, h } from '/node_modules/@vue/runtime-dom/dist/runtime-dom.esm-browser.js'
import { rendererOptions } from './runtime-dom.js'

const app = document.querySelector('#app')
const vnode = h('h1', { class: 'title', style: { color: 'red' }, onClick: () => alert('hello') }, 'handsome jw')

const renderer = createRenderer(rendererOptions)
renderer.render(vnode, app)
```
- 渲染结果：
  - `class` 设置为 `title`
  - `style` 应用内联红色
  - 点击触发 `alert('hello')`

## 实现要点与踩坑
- **[合并顺序]** 使用 `Object.assign({}, nodeOps, { patchProp })`，否则自定义 `patchProp` 可能被覆盖。
- **[事件命名约定]** 采用 `onXxx`（X 为大写），与正则 `/^on[A-Z]/` 配合更清晰；`onclick` 不会匹配该约定。
- **[invoker 模式]** 通过缓存 `invoker` 并更新其 `value`，避免重复 add/remove，性能更好且易于管理解绑。
- **[样式清理]** `patchStyle` 需对比 `prevValue`，将不存在于 `nextValue` 的键置空，避免旧样式残留。

## 与官方渲染器的关系
- 这里实现的是 DOM 平台侧的“能力集”（`rendererOptions`），可以配合官方的 `createRenderer` 使用，从而在学习或自定义渲染流程时，替换/扩展平台能力（如自定义事件系统、属性策略等）。
