export * from "@vue/reactivity";

import { nodeOps } from "./nodeOps";
import patchProp from "./patchProp";

// 将节点操作和属性操作合并
const rendererOptions = Object.assign({}, nodeOps, { patchProp });
function createRenderer(rendererOptions) {
  return {
    render: (vnode, container) => {},
  };
}

// createRenderer(rendererOptions);

export { rendererOptions }
