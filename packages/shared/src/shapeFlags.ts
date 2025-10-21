/**
 * 用于标识 VNode 类型的位标志枚举
 * 使用位运算可以高效地进行类型判断和组合多个标志
 */
export enum ShapeFlags {
  ELEMENT = 1,                      // 0000000001 表示普通 HTML 元素
  FUNCTIONAL_COMPONENT = 1 << 1,    // 0000000010 表示函数式组件
  STATEFUL_COMPONENT = 1 << 2,      // 0000000100 表示有状态组件
  TEXT_CHILDREN = 1 << 3,           // 0000001000 表示子节点是文本
  ARRAY_CHILDREN = 1 << 4,          // 0000010000 表示子节点是数组
  SLOTS_CHILDREN = 1 << 5,          // 0000100000 表示子节点是插槽
  TELEPORT = 1 << 6,                // 0001000000 表示 teleport 组件
  SUSPENSE = 1 << 7,                // 0010000000 表示 suspense 组件
  COMPONENT_SHOULD_KEEP_ALIVE = 1 << 8,  // 0100000000 表示组件应该被 keep-alive
  COMPONENT_KEPT_ALIVE = 1 << 9,    // 1000000000 表示组件已被 keep-alive 缓存
  COMPONENT = ShapeFlags.STATEFUL_COMPONENT | ShapeFlags.FUNCTIONAL_COMPONENT,  // 组件标志（有状态组件 | 函数式组件）
}
