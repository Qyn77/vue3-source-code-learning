/**
*  在这里主要做了 你传递了一个对象给 reactive ，然后这个对象创建响应式对象（proxy）
*  为了防止同一个对象被重复的代理（比如我创建了一个person对象，然后我进行了两次传递给reactive），我们通过 WeakMap 做了一个缓存，如果已经被代理，就返回之前存储的代理对象
*  为了防止已经被代理的对象继续被代理，我们就进行判断，其是否具有 reactiveFalgs.IS_REACTIVE 这个属性，如果有就说明传递进来的已经是一个代理对象了，直接返回就好
*/
import { reactiveFlags } from "./constants"
import { mutableHandlers } from "./baseHandle";

// 做缓存,记录代理后的结果，可以复用
const reactiveMap = new WeakMap();

function createReactiveObject(target) {
  // 统一判断，响应式对象必须是对象才可以
  // 如果传入的不是对象直接返回原始值
  if (typeof target !== "object") return target;

  // 判断对象是否已经被代理
  if (target[reactiveFlags.IS_REACTIVE]) return target;

  // 如果有，直接取缓存
  const exitsProxy = reactiveMap.get(target);
  if (exitsProxy) return exitsProxy;

  let proxy = new Proxy(target, mutableHandlers);
  // 在创建完代理之后就可以寸了
  reactiveMap.set(target, proxy);
  return proxy;
}

export function reactive(target) {
  return createReactiveObject(target);
}

export function toReactive(value){
    return (typeof value === 'object') ? reactive(value) : value;
}

export function isReactive(value){
  return !!(value && value[reactiveFlags.IS_REACTIVE])
}