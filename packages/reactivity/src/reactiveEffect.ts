import { activeEffect, trackEffect,triggerEffects } from "./effect";

const targetMap = new WeakMap(); // 存放依赖收集的关系

export const createDep = (cleanup, key) => {
  const dep = new Map() as any; // 创建的还是一个收集器
  dep.cleanup = cleanup;
  dep.name = key;
  return dep;
};
export function track(target, key) {
  // 如果有 activeEffect 这个对象的话，就说明这个key是在 effect 中访问的，如果没有则在effect之外，不用进行收集
  if (activeEffect) {
    let depsMap = targetMap.get(target);

    if (!depsMap) {
      // 新增的
      targetMap.set(target, (depsMap = new Map()));
    }

    let dep = depsMap.get(key);
    if (!dep) {
      depsMap.set(
        key,
        (dep = createDep(() => {
          depsMap.delete(key); // 后面用于清理不需要的属性
        }, key))
      );
    }

    trackEffect(activeEffect, dep); // 将当前的 effect 放到dep
  }
}

//
export function trigger(target, key, newValue, oldValue) {
  const depsMap = targetMap.get(target);

  if (!depsMap) {
    // 找不到对象直接return
    return;
  }

  let dep = depsMap.get(key);
  if (dep) {
    // 修改的属性对应了effect
    triggerEffects(dep);
  }
}
