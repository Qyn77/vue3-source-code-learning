import { isString, ShapeFlags } from "@vue/shared";

export function createVnode(type, props, children?) {
  const shapeFlag = isString(type)
    ? ShapeFlags.ELEMENT
    : ShapeFlags.STATEFUL_COMPONENT;
  const vnode = {
    _v_isVnode: true,
    type,
    props,
    children,
    key: props?.key, // diff 算法要用到的key
    el: null, // 虚拟节点需要对应的真实的节点是谁
    shapeFlag,
  };

  if (children) {
    if (Array.isArray(children)) {
      vnode.shapeFlag |= ShapeFlags.ARRAY_CHILDREN;
    } else {
      children = String(children);
      vnode.shapeFlag |= ShapeFlags.TEXT_CHILDREN;
    }
  }
  return vnode;
}

export function isVnode(value) {
  return value?._v_isVnode;
}
