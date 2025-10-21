# createRenderer、render、h 三大核心函数实现思路

## 整体架构概览

Vue3 的渲染系统采用分层设计，核心分为两层：

- **runtime-core**: 平台无关的核心渲染逻辑
- **runtime-dom**: 浏览器平台特定的实现

```
runtime-dom (浏览器平台)
    ↓ 提供 DOM 操作 API
runtime-core (平台无关的渲染逻辑)
```

---

## 一、h 函数的实现思路

### 1.1 核心职责
**参数规范化**：将多种形式的参数统一转换为 `createVnode` 所需的标准格式。

### 1.2 实现逻辑

```typescript
h(type, propsOrChildren?, children?)
```

#### 参数形式分析

**情况1: 两个参数 (l === 2)**
```javascript
// 根据第二个参数的类型判断
if (isObject(propsOrChildren) && !Array.isArray(propsOrChildren)) {
  if (isVnode(propsOrChildren)) {
    // h('div', vnode) → 单个虚拟节点作为子节点
    return createVnode(type, null, [propsOrChildren])
  } else {
    // h('div', { id: 'app' }) → 对象是属性
    return createVnode(type, propsOrChildren)
  }
} else {
  // h('div', [child1, child2]) → 数组或文本作为子节点
  // h('div', 'text') → 文本作为子节点
  return createVnode(type, null, propsOrChildren)
}
```

**情况2: 三个或更多参数 (l >= 3)**
```javascript
if (l > 3) {
  // h('div', props, child1, child2, child3)
  // 收集第三个参数之后的所有参数作为子节点数组
  children = Array.from(arguments).slice(2)
} else if (l === 3 && isVnode(children)) {
  // h('div', props, vnode)
  // 单个虚拟节点需要包装成数组
  children = [children]
}
return createVnode(type, propsOrChildren, children)
```

### 1.3 设计要点

- **灵活性**：支持多种调用形式，提升开发体验
- **类型识别**：准确判断参数是属性、子节点还是虚拟节点
- **统一输出**：确保最终调用 `createVnode` 时参数格式统一

---

## 二、createVnode 函数的实现思路

### 2.1 核心职责
创建虚拟节点对象，标记节点类型和子节点类型。

### 2.2 实现逻辑

#### 节点类型标记
```javascript
const shapeFlag = isString(type)
  ? ShapeFlags.ELEMENT           // 普通 HTML 元素
  : ShapeFlags.STATEFUL_COMPONENT // 组件
```

#### 虚拟节点结构
```javascript
const vnode = {
  _v_isVnode: true,    // 标识是虚拟节点
  type,                // 元素类型或组件
  props,               // 属性对象
  children,            // 子节点
  key: props?.key,     // diff 算法使用的 key
  el: null,            // 对应的真实 DOM（初始为 null）
  shapeFlag,           // 节点类型标志
}
```

#### 子节点类型标记
```javascript
if (children) {
  if (Array.isArray(children)) {
    // 数组子节点：使用按位或运算添加标志
    vnode.shapeFlag |= ShapeFlags.ARRAY_CHILDREN
  } else {
    // 文本子节点：转换为字符串
    children = String(children)
    vnode.shapeFlag |= ShapeFlags.TEXT_CHILDREN
  }
}
```

### 2.3 设计要点

#### ShapeFlags 位运算优化
使用位运算高效标记和判断节点类型：
```javascript
// 标记类型（按位或）
vnode.shapeFlag |= ShapeFlags.TEXT_CHILDREN

// 判断类型（按位与）
if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
  // 是文本子节点
}
```

**优势**：
- 一个数字可以同时表示多个状态
- 位运算性能高
- 内存占用小

---

## 三、createRenderer 函数的实现思路

### 3.1 核心职责
创建平台无关的渲染器，通过依赖注入实现跨平台。

### 3.2 架构设计

#### 依赖注入模式
```javascript
export function createRenderer(rendererOptions) {
  // 解构平台相关的操作方法
  const {
    insert: hostInsert,           // 插入节点
    remove: hostRemove,           // 移除节点
    createElement: hostCreateElement,  // 创建元素
    createText: hostCreateText,   // 创建文本节点
    setText: hostSetText,         // 设置文本
    setElementText: hostSetElementText, // 设置元素文本
    parentNode: hostParentNode,   // 获取父节点
    nextSibling: hostNextSibling, // 获取下一个兄弟节点
    patchProp: hostPatchProp,     // 更新属性
  } = rendererOptions
  
  // 返回 render 函数
  return { render }
}
```

### 3.3 核心渲染流程

#### 1. render 函数
```javascript
render: (vnode, container) => {
  // 获取上次的虚拟节点
  patch(container._vnode || null, vnode, container)
  // 保存当前虚拟节点供下次对比
  container._vnode = vnode
}
```

**设计思路**：
- 将虚拟节点保存在容器上 (`container._vnode`)
- 每次渲染时对比新旧虚拟节点
- 为后续的 diff 算法预留接口

#### 2. patch 函数（核心调度）
```javascript
const patch = (n1, n2, container) => {
  if (n1 === n2) {
    return // 相同节点直接返回
  }
  
  if (n1 === null) {
    mountElement(n2, container) // 初始化渲染
  } else {
    // 更新逻辑（diff 算法）
  }
}
```

**设计思路**：
- `n1` 为旧节点，`n2` 为新节点
- 初次渲染时 `n1` 为 `null`，走挂载流程
- 后续渲染时进行 diff 更新（当前未实现）

#### 3. mountElement 函数（挂载元素）
```javascript
const mountElement = (vnode, container) => {
  const { type, children, props, shapeFlag } = vnode
  
  // 1. 创建元素
  let el = hostCreateElement(type)
  
  // 2. 处理子节点
  if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
    hostSetElementText(el, children)
  } else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
    mountChildren(children, el)
  }
  
  // 3. 设置属性
  if (props) {
    for (const key in props) {
      hostPatchProp(el, key, null, props[key])
    }
  }
  
  // 4. 插入容器
  hostInsert(el, container)
}
```

**处理流程**：
1. 创建真实 DOM 元素
2. 根据 `shapeFlag` 处理不同类型的子节点
3. 设置元素属性
4. 插入到父容器

#### 4. mountChildren 函数（挂载子节点）
```javascript
const mountChildren = (children, container) => {
  for (let i = 0; i < children.length; i++) {
    const child = children[i]
    // 递归调用 patch 处理每个子节点
    patch(null, child, container)
  }
}
```

**设计思路**：
- 遍历子节点数组
- 递归调用 `patch` 处理每个子节点
- 子节点可能是文本或虚拟节点

### 3.4 设计要点

#### 平台无关性
- `runtime-core` 不直接操作 DOM
- 所有平台相关操作通过参数传入
- 可以轻松适配不同平台（Web、小程序、Native）

#### 递归渲染
- `patch` → `mountElement` → `mountChildren` → `patch`
- 形成递归循环，处理嵌套结构

#### 位运算优化
```javascript
// 高效判断子节点类型
if (shapeFlag & ShapeFlags.TEXT_CHILDREN) { }
if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) { }
```

---

## 四、runtime-dom 的实现思路

### 4.1 核心职责
提供浏览器平台的 DOM 操作 API，并创建浏览器专用的渲染器。

### 4.2 实现结构

#### 1. nodeOps（节点操作）
```javascript
export const nodeOps = {
  insert(el, parent, anchor) {
    parent.insertBefore(el, anchor || null)
  },
  remove(el) {
    const parent = el.parentNode
    if (parent) parent.removeChild(el)
  },
  createElement(type) {
    return document.createElement(type)
  },
  createText(text) {
    return document.createTextNode(text)
  },
  setText(el, text) {
    el.nodeValue = text
  },
  setElementText(el, text) {
    el.textContent = text
  },
  parentNode(el) {
    return el.parentNode
  },
  nextSibling(el) {
    return el.nextSibling
  }
}
```

#### 2. patchProp（属性操作）
```javascript
export default function patchProp(el, key, prevValue, nextValue) {
  if (key === "class") {
    patchClass(el, nextValue)           // 类名
  } else if (key === "style") {
    patchStyle(el, prevValue, nextValue) // 样式
  } else if (/^on[^a-z]/.test(key)) {
    patchEvent(el, key, nextValue)      // 事件
  } else {
    patchAttribute(el, key, nextValue)  // 普通属性
  }
}
```

**设计思路**：
- 区分不同类型的属性
- `class` 和 `style` 需要特殊处理
- 事件通过正则匹配 `on` 开头的属性
- 其他作为普通属性处理

#### 3. 合并选项并创建渲染器
```javascript
// 合并节点操作和属性操作
const rendererOptions = Object.assign({}, nodeOps, { patchProp })

// 创建浏览器平台的 render 函数
export const render = (vnode, container) => {
  return createRenderer(rendererOptions).render(vnode, container)
}
```

### 4.3 设计要点

- **关注点分离**：节点操作和属性操作分离
- **平台适配**：通过不同的 `rendererOptions` 适配不同平台
- **可扩展性**：后续可以轻松添加新的属性处理逻辑

---

## 五、完整渲染流程示例

```javascript
import { h, render } from '@vue/runtime-dom'

// 1. 使用 h 函数创建虚拟节点
const vnode = h('div', { id: 'app', class: 'container' }, [
  h('h1', null, 'Hello Vue3'),
  h('p', null, 'Learning Source Code')
])

// 虚拟节点结构：
// {
//   type: 'div',
//   props: { id: 'app', class: 'container' },
//   children: [
//     { type: 'h1', children: 'Hello Vue3', ... },
//     { type: 'p', children: 'Learning Source Code', ... }
//   ],
//   shapeFlag: ELEMENT | ARRAY_CHILDREN,
//   ...
// }

// 2. 调用 render 渲染到容器
render(vnode, document.querySelector('#root'))
```

### 执行流程

1. **h 函数**：规范化参数，调用 `createVnode`
2. **createVnode**：创建虚拟节点，标记类型
3. **render**：调用 `patch(null, vnode, container)`
4. **patch**：检测到 `n1 === null`，调用 `mountElement`
5. **mountElement**：
   - 创建 `div` 元素
   - 检测到 `ARRAY_CHILDREN`，调用 `mountChildren`
   - 设置 `id` 和 `class` 属性
   - 插入到 `#root` 容器
6. **mountChildren**：
   - 遍历子节点，递归调用 `patch`
   - 创建 `h1` 和 `p` 元素
   - 设置文本内容
   - 插入到 `div` 父元素

---

## 六、核心设计模式总结

### 6.1 依赖注入模式
`createRenderer` 通过参数注入平台相关操作，实现跨平台能力。

### 6.2 位运算优化
使用 `ShapeFlags` 高效标记和判断节点类型。

### 6.3 递归设计
`patch` 函数递归处理虚拟节点树，完成整个渲染。

### 6.4 分层架构
```
应用层
  ↓
runtime-dom (浏览器 DOM 操作)
  ↓
runtime-core (平台无关渲染逻辑)
```

### 6.5 关注点分离
- **h**：参数规范化
- **createVnode**：创建虚拟节点
- **createRenderer**：渲染逻辑
- **nodeOps**：节点操作
- **patchProp**：属性操作

---

## 七、后续扩展方向

### 7.1 当前已实现
- ✅ 虚拟节点创建
- ✅ 初始化渲染
- ✅ 元素和文本子节点处理
- ✅ 属性设置

### 7.2 待实现功能
- ⏳ diff 算法（更新逻辑）
- ⏳ 组件渲染
- ⏳ 事件处理完善
- ⏳ 生命周期钩子
- ⏳ Fragment、Teleport、Suspense 等特殊节点

---

## 八、关键代码位置索引

| 功能 | 文件路径 |
|------|----------|
| h 函数 | `packages/runtime-core/src/h.ts` |
| createVnode | `packages/runtime-core/src/createVnode.ts` |
| createRenderer | `packages/runtime-core/src/renderer.ts` |
| ShapeFlags | `packages/shared/src/shapeFlags.ts` |
| nodeOps | `packages/runtime-dom/src/nodeOps.ts` |
| patchProp | `packages/runtime-dom/src/patchProp.ts` |
| 浏览器 render | `packages/runtime-dom/src/index.ts` |

---

**总结**：通过这三个核心函数的配合，实现了从 JSX/模板 → 虚拟节点 → 真实 DOM 的完整渲染流程，为 Vue3 的响应式更新和组件系统奠定了基础。
