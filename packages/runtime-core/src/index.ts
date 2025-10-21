import { ShapeFlags } from "@vue/shared";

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

  const mountChildren = (children, container) => {
    for (let i = 0; i < children.length; i++) {
      // child 可能是纯文本元素
      const child = children[i];
      patch(null, child, container);
    }
  };

  // 创建元素
  const mountElement = (vnode, container) => {
    const { type, children, props, shapeFlag } = vnode;
    // 创建元素
    let el = hostCreateElement(type);

    if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
      hostSetElementText(el, children);
    } else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
      mountChildren(children, el);
    }
    // 设置属性
    if (props) {
      for (const key in props) {
        hostPatchProp(el, key, null, props[key]);
      }
    }
    // 插入
    hostInsert(el, container);
  };

  // 渲染走这里，更新也走这里
  const patch = (n1, n2, container) => {
    if (n1 === n2) {
      // 两次渲染一个元素时直接跳过
      return;
    }
    // 初始化
    if (n1 === null) {
      mountElement(n2, container);
    } else {
      // 更新
    }
  };
  return {
    // 多次调用render会进行虚拟节点的比较，再进行更新
    // 将虚拟节点变成真实节点进行渲染
    render: (vnode, container) => {
      patch(container._vnode || null, vnode, container);
      container._vnode = vnode;
    },
  };
}

// 完全不关心如何渲染 可以跨平台
