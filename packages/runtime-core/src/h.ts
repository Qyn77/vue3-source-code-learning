import { isObject } from "@vue/shared";
import { createVnode, isVnode } from "./createVnode";

export function h(type, propsOrChildren?: any, children?: any) {
  let l = arguments.length;
  if (l === 2) {
    // 如果当前是对象 不是数组，则说明是属性或者虚拟节点
    if (isObject(propsOrChildren) && !Array.isArray(propsOrChildren)) {
      // 如果是虚拟节点
      if (isVnode(propsOrChildren)) {
        return createVnode(type, null, [propsOrChildren]);
      }else{
        // 如果是属性
        return createVnode(type, propsOrChildren);
      }
    }
    // 儿子 是数组 或者 文本
    return createVnode(type, null, propsOrChildren);
  } else {
    if (l > 3) {
      children = Array.from(arguments).slice(2);
    } else if (l === 3 && isVnode(children)) {
      children = [children];
    }
    return createVnode(type, propsOrChildren, children);
  }
}