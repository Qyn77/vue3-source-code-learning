export enum reactiveFlags {
  IS_REACTIVE = "__v_isReactive",
}

export enum DirtyLevels {
  Dirty = 4,  // 脏值 意味着去只要运行计算属性
  NoDirty = 0,  // 不脏值 意味着不需要运行计算属性，用上一次的返回结果
}