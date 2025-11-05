import { ShapeFlags } from "@vue/shared";
import { isSameVnode } from "./createVnode";
import { patchStyle } from "packages/runtime-dom/src/modules/patchStyle";

/**
 * 执行思维（Execution Thinking）
 * 1. createRenderer 汇总宿主渲染 API，render 函数从容器根发起 patch。
 * 2. patch 根据新旧 vnode 是否兼容来决定首次挂载或复用更新。
 * 3. 元素节点首次经过 mountElement，更新路径则进入 patchElement -> patchProps/patchChildren。
 * 4. patchChildren 处理文本与数组两大分支，数组场景下调用 patchKeyedChildren 完成 diff。
 * 5. patchKeyedChildren 先同步头尾，再用 key 对应 + LIS 计算最少的移动与插入，实现稳定更新。
 */

/**
 * 创建一个渲染器实例
 * @param rendererOptions 渲染器选项，包含平台特定的DOM操作方法
 * @returns 包含render方法的对象
 */
export function createRenderer(rendererOptions) {
  // core 中不关心如何渲染
  const {
    insert: hostInsert,
    remove: hostRemove,
    createElement: hostCreateElement,
    createText: hostCreateText,
    setText: hostSetText,
    setElementText: hostSetElementText,
    parentNode: hostParentNode,
    nextSibling: hostNextSibling,
    patchProp: hostPatchProp,
  } = rendererOptions;

  /**
   * 挂载子节点
   * @param children 子节点数组
   * @param container 容器元素
   */
  const mountChildren = (children, container) => {
    // 逐个深度优先挂载子 vnode（mount children in depth-first order）
    for (let i = 0; i < children.length; i++) {
      // 子节点既可能是文本也可能是元素 vnode，统一交给 patch 递归处理
      const child = children[i];
      patch(null, child, container);
    }
  };
  
  /**
   * 挂载元素节点
   * @param vnode 虚拟节点
   * @param container 容器元素
   * @param anchor 锚点元素，用于指定插入位置
   */
  // 交给宿主创建真实 DOM 元素 vnode 对应的真实 DOM 并挂载
  const mountElement = (vnode, container, anchor) => {
    const { type, children, props, shapeFlag } = vnode;
    // 交给宿主创建真实 DOM 元素 vnode 对应的真实 DOM 并挂载
    let el = hostCreateElement(type);
    // 创建出的宿主元素需要挂到 vnode.el 上，供后续复用/移动
    vnode.el = el;

    // 根据子节点类型进行不同处理
    if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
      // 文本子节点
      hostSetElementText(el, children);
    } else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
      // 数组子节点
      mountChildren(children, el);
    }
    
    // 处理 props/attrs
    if (props) {
      for (const key in props) {
        hostPatchProp(el, key, null, props[key]);
      }
    }
    
    // 插入到父容器到父容器
    hostInsert(el, container, anchor);
  };
  
  /**
   * 卸载虚拟节点及其对应的真实DOM元素
   * @param vnode 要卸载的虚拟节点
   */
  const unmount = (vnode) => {
    // 删除真实 DOM 元素
    hostRemove(vnode.el);
  };
  
  /**
   * 处理元素类型的虚拟节点
   * @param n1 旧的虚拟节点
   * @param n2 新的虚拟节点
   * @param container 容器节点
   * @param anchor 锚点元素
   */
  const processElement = (n1, n2, container, anchor) => {
    if (n1 === null) {
      // 初次挂载
      mountElement(n2, container, anchor);
    } else {
      // 复用已有 DOM，进入更新
      patchElement(n1, n2, container);
    }
  };
  
  /**
   * 比较并更新元素的属性
   * @param oldProps 旧的属性对象
   * @param newProps 新的属性对象
   * @param el 真实DOM元素
   */
  const patchProps = (oldProps, newProps, el) => {
    // 遍历新属性，更新或添加属性
    for (const key in newProps) {
      hostPatchProp(el, key, oldProps[key], newProps[key]);
    }
    // 遍历旧属性，移除在新属性中不存在的属性
    for (const key in oldProps) {
      if (key in newProps) {
        continue;
      }
      hostPatchProp(el, key, oldProps[key], null);
    }
  };
  
  /**
   * 卸载子节点数组中的所有虚拟节点
   * @param children 子节点数组
   */
  const unmountChildren = (children) => {
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      unmount(child);
    }
  };
  
  /**
   * 比较并更新子节点
   * @param n1 旧的虚拟节点
   * @param n2 新的虚拟节点
   * @param el 真实DOM元素
   */
  const patchChildren = (n1, n2, el) => {
    // 子节点按文本/数组两种形态分别处理（text vs. array children）
    const c1 = n1.children;
    const c2 = n2.children;
    const prevShapeFlag = n1.shapeFlag;
    const shapeFlag = n2.shapeFlag;

    // children 更新场景速查：
    // 1) 新的是文本，旧的是数组 -> 先卸载旧数组
    // 2) 新旧都是文本 -> 内容不同才替换
    // 3) 新旧都是数组 -> 进入 keyed diff
    // 4) 旧的是数组，新的不是数组 -> 卸载旧 children
    // 5) 旧的是文本，新的为空 -> 清空内容
    // 6) 旧的是文本，新的为数组 -> 清空后再挂载数组
    if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
      // 新子节点是文本
      if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
        // 旧子节点是数组，需要先卸载
        unmountChildren(c1);
      }
      // 如果新旧文本不同，则更新文本内容
      if (c2 !== c1) {
        hostSetElementText(el, c2);
      }
    } else {
      // 新子节点不是文本
      if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
        // 旧子节点是数组
        if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
          // 新旧都是数组，执行 keyed diff
          patchKeyedChildren(c1, c2, el);
        } else {
          // 新子节点不是数组，卸载旧子节点数组
          unmountChildren(c1);
        }
      } else {
        // 旧子节点是文本或空
        if (prevShapeFlag & ShapeFlags.TEXT_CHILDREN) {
          // 旧子节点是文本，清空
          hostSetElementText(el, "");
        }
        // 如果新子节点是数组，挂载新子节点
        if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
          mountChildren(c2, el);
        }
      }
    }
  };

  /**
   * 对比带key的子节点数组（核心diff算法）
   * @param c1 旧子节点数组
   * @param c2 新子节点数组
   * @param container 容器元素
   * @param parentAnchor 父锚点
   */
  // diff 算法，比较儿子的差异，更新el
  const patchKeyedChildren = (c1, c2, container, parentAnchor = null) => {
    // keyed diff 三段式：头尾同步 -> 处理中段 -> 基于 LIS 调整移动
    // 1. 头尾同步，尽量缩小需要 diff 的中间区间
    let i = 0; // 从头部开始同步的索引
    const l2 = c2.length; // 新子节点数组长度
    let e1 = c1.length - 1; // 旧子节点数组尾部索引
    let e2 = l2 - 1; // 新子节点数组尾部索引

    // 从头部开始同步相同节点
    while (i <= e1 && i <= e2) {
      const n1 = c1[i];
      const n2 = c2[i];
      if (isSameVnode(n1, n2)) {
        patch(n1, n2, container);
      } else {
        break;
      }
      i++;
    }

    // 从尾部开始同步相同节点
    while (i <= e1 && i <= e2) {
      const n1 = c1[e1];
      const n2 = c2[e2];
      if (isSameVnode(n1, n2)) {
        patch(n1, n2, container);
      } else {
        break;
      }
      e1--;
      e2--;
    }

    // 2. 处理纯新增或纯卸载的场景
    if (i > e1) {
      // 旧节点已经处理完，说明都是新增节点
      if (i <= e2) {
        const nextPos = e2 + 1;
        const anchor = nextPos < l2 ? c2[nextPos].el : parentAnchor;
        while (i <= e2) {
          const n2 = c2[i];
          patch(null, n2, container, anchor);
          i++;
        }
      }
      return;
    } else if (i > e2) {
      // 新节点已经处理完，说明都是需要卸载的节点
      while (i <= e1) {
        unmount(c1[i]);
        i++;
      }
      return;
    }

    // 3. 乱序 diff
    const s1 = i; // 旧子节点乱序部分的起始索引
    const s2 = i; // 新子节点乱序部分的起始索引

    // 建立新子节点key到索引的映射
    const keyToNewIndexMap = new Map();
    for (let i = s2; i <= e2; i++) {
      const nextChild = c2[i];
      if (nextChild.key != null) {
        keyToNewIndexMap.set(nextChild.key, i);
      }
    }

    // 需要patch的节点数量
    const toBePatched = e2 - s2 + 1;
    let patched = 0; // 已处理的节点数
    let maxNewIndexSoFar = 0; // 用于判断是否需要移动
    let moved = false; // 是否需要重新排序

    // 建立新索引到旧索引的映射数组
    const newIndexToOldIndexMap = new Array(toBePatched).fill(0);

    // 遍历旧子节点乱序部分
    for (let i = s1; i <= e1; i++) {
      const prevChild = c1[i];

      if (patched >= toBePatched) {
        // 所有新节点都已处理，卸载多余的旧节点
        unmount(prevChild);
        continue;
      }

      let newIndex: number | undefined;
      if (prevChild.key != null) {
        // 通过key快速查找对应的新节点索引
        newIndex = keyToNewIndexMap.get(prevChild.key);
      } else {
        // 没有key则遍历查找
        for (let j = s2; j <= e2; j++) {
          if (newIndexToOldIndexMap[j - s2] === 0 && isSameVnode(prevChild, c2[j])) {
            newIndex = j;
            break;
          }
        }
      }

      if (newIndex === undefined) {
        // 找不到对应的新节点，卸载旧节点
        unmount(prevChild);
      } else {
        // 找到对应的新节点
        newIndexToOldIndexMap[newIndex - s2] = i + 1;
        if (newIndex >= maxNewIndexSoFar) {
          maxNewIndexSoFar = newIndex;
        } else {
          moved = true;
        }
        // 更新节点
        patch(prevChild, c2[newIndex], container);
        patched++;
      }
    }

    // 获取最长递增子序列，用于优化DOM操作
    const increasingNewIndexSequence = moved ? getSequence(newIndexToOldIndexMap) : [];
    let j = increasingNewIndexSequence.length - 1;

    // 从后往前处理节点，确保正确插入位置
    for (let i = toBePatched - 1; i >= 0; i--) {
      const nextIndex = s2 + i;
      const nextChild = c2[nextIndex];
      const anchor = nextIndex + 1 < l2 ? c2[nextIndex + 1].el : parentAnchor;

      if (newIndexToOldIndexMap[i] === 0) {
        // 新节点，直接挂载
        patch(null, nextChild, container, anchor);
      } else if (moved) {
        // 需要移动的节点
        if (j < 0 || increasingNewIndexSequence[j] !== i) {
          // 不在最长递增子序列中，需要移动
          hostInsert(nextChild.el, container, anchor);
        } else {
          // 在最长递增子序列中，不需要移动
          j--;
        }
      }
    }
  };

  /**
   * 更新元素节点
   * @param n1 旧虚拟节点
   * @param n2 新虚拟节点
   * @param container 容器元素
   */
  const patchElement = (n1, n2, container) => {
    // 比较元素的差异 肯定需要复用dom元素
    // 比较属性和元素的子节点
    let el = (n2.el = n1.el); // 复用dom元素
    let oldProps = n1.props || {};
    let newProps = n2.props || {};

    // 比较属性
    patchProps(oldProps, newProps, el);
    // 比较子节点
    patchChildren(n1, n2, el);
  };

  /**
   * 虚拟节点对比的核心方法（统一入口）
   * @param n1 旧虚拟节点
   * @param n2 新虚拟节点
   * @param container 容器元素
   * @param anchor 锚点元素
   */
  // 渲染走这里，更新也走这里
  // patch 是所有 vnode diff 的统一入口（single entry for vnode diff）
  const patch = (n1, n2, container, anchor = null) => {
    if (n1 === n2) {
      // 两次渲染一个元素时直接跳过
      return;
    }
    // 直接移除老的dom元素，初始化新的dom元素
    if (n1 && !isSameVnode(n1, n2)) {
      // 不是同一个节点
      unmount(n1);
      n1 = null; // 就会执行后续 n2的初始化
    }
    // 初始化
    if (n1 === null) {
      mountElement(n2, container, anchor);
    } else {
      // 更新
      processElement(n1, n2, container, anchor); // 对元素处理
    }
  };
  
  return {
    // 多次调用render会进行虚拟节点的比较，再进行更新
    // 将虚拟节点变成真实节点进行渲染
    /**
     * 渲染虚拟节点到容器中
     * @param vnode 虚拟节点
     * @param container 容器元素
     */
    render: (vnode, container) => {
      patch(container._vnode || null, vnode, container);
      container._vnode = vnode;
    },
  };
}

/**
 * 计算最长递增子序列（用于优化DOM操作）
 * @param arr 数字数组
 * @returns 最长递增子序列的索引数组
 */
// 最长递增子序列（LIS）帮助判定哪些节点已经在正确顺序（LIS keeps nodes in place）
function getSequence(arr: number[]): number[] {
  const p = arr.slice();
  const result: number[] = [];

  let u: number;
  let v: number;
  let c: number;

  for (let i = 0; i < arr.length; i++) {
    const arrI = arr[i];
    if (arrI === 0) {
      continue;
    }
    const lastIndex = result.length - 1;
    if (lastIndex < 0 || arr[result[lastIndex]] < arrI) {
      p[i] = lastIndex >= 0 ? result[lastIndex] : -1;
      result.push(i);
      continue;
    }

    u = 0;
    v = lastIndex;
    while (u < v) {
      c = ((u + v) / 2) | 0;
      if (arr[result[c]] < arrI) {
        u = c + 1;
      } else {
        v = c;
      }
    }

    if (arrI < arr[result[u]]) {
      if (u > 0) {
        p[i] = result[u - 1];
      }
      result[u] = i;
    }
  }

  let len = result.length;
  let last = len > 0 ? result[len - 1] : 0;
  while (len-- > 0) {
    result[len] = last;
    last = p[last];
  }

  return result;
}