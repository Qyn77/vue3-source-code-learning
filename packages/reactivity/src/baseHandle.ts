/**
 * 这里主要是 proxy 要进行的操作
 * 当我进行取值的时候要进行依赖收集
 * 当我赋值的时候要进行触发更新
 */

import { activeEffect } from "./effect";
import { track, trigger } from "./reactiveEffect";
import { reactive } from "./reactive";
export enum reactiveFalgs {
  IS_REACTIVE = "__v_isReactive",
}

// proxy 需要搭配 Reflect 来使用
export const mutableHandlers: ProxyHandler<any> = {
  // receiver 是实例本身 例如 let proxy = reactive(obj)  proxy就是receiver
  get(target, key, receiver) {
    if (key === reactiveFalgs.IS_REACTIVE) return true;

    // 当取值的时候 应该让响应式属性和effect映射起来

    // 依赖收集
    track(target, key); // 收集这个对象的这个属性，和effect关联在一起
    let res = Reflect.get(target, key, receiver);
    if(typeof target === "object"){  // 当取值也是对象的时候，对这个对象继续进行代理
       return reactive(res)
    }
    return res
  },
  set(target, key, value, receiver) {
    // 找到属性 让对应的effect重新执行

    let oldValue = target[key];
    let result = Reflect.set(target, key, value, receiver);
    if (oldValue !== value) {
      // 需要触发页面更新
      trigger(target, key, value, oldValue);
    }
    // 触发更新

    return result;
  },
};
