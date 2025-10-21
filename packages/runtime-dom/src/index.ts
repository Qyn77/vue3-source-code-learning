import { nodeOps } from "./nodeOps";
import patchProp from "./patchProp";
import { createRenderer } from "@vue/runtime-core";
// 将节点操作和属性操作合并
const rendererOptions = Object.assign({}, nodeOps, { patchProp });

// render 方法采用dom API进行渲染
export const render = (vnode,container)=>{
  return createRenderer(rendererOptions).render(vnode,container);
}
export * from "@vue/runtime-core";
