import { ReactiveEffect } from "./effect";
import { isObject } from "@vue/shared";
import { isReactive } from "./reactive";
import { isRef } from "./ref";

export function watch(source, cb, options = {} as any) {
  // watchEffect 也是基于 doWatch 来实现的
  return doWatch(source, cb, options);
}

function doWatch(source, cb, { deep, immediate }) {
  const reactiveGetter = (source) => {
    return traverse(source, deep === false ? 1 : undefined);
  };
  // 产生一个可以给 ReactiveEffect 来使用的getter ，需要对这个对象进行取值操作，会关联当前的reactiveEffect
  let getter;
  if (isReactive(source)) {
    getter = () => reactiveGetter(source);
  } else if (isRef(source)) {
    getter = () => source.value;
  }

  let oldValue;
  let clean
  const job = () => {
    if (cb) {
      const newValue = effect.run();

      if(clean){
        clean()  // 执行回调之前先调用上一次的清理操作进行清理
      }

      cb(newValue, oldValue);
      oldValue = newValue;
    } else {
      effect.run(); // watchEffect
    }
  };
  const effect = new ReactiveEffect(getter, job);
  if (cb) {
    if (immediate) {
      // 判断是否是立即执行
      job();
    } else {
      oldValue = effect.run();
    }
  } else {
    // watchEffect
    effect.run();
  }

  const unwatch = () => {
    effect.stop()
  };
  return unwatch;
}

// 遍历  控制depth以及当前遍历到了哪一层
function traverse(source, depth, currentDepth = 0, seen = new Set()) {
  if (!isObject(source)) return source;

  if (seen.has(source)) {
    return source;
  }
  seen.add(source);

  if (depth) {
    if (depth <= currentDepth) {
      return source;
    }
    currentDepth++; // 根据deep属性来看是否深度
  }

  for (let key in source) {
    traverse(source[key], depth, currentDepth, seen);
  }
  return source; // 遍历就会触发每个属性的get
}

export function watchEffect(source, options = {}) {
  // 没有 cb 就是watchEffect
  return doWatch(source, null, options as any);
}
