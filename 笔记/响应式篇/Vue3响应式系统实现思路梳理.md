# Vue3 响应式系统实现思路梳理

## 概述
本文档梳理了从零开始实现 Vue3 响应式系统的核心思路，包括 reactive、effect、依赖收集和触发更新的完整流程。

## 核心架构设计

### 1. 响应式对象创建 (reactive.ts)

#### 核心思路
- **目标**：将普通对象转换为响应式对象（Proxy）
- **缓存机制**：使用 WeakMap 避免重复代理同一个对象
- **防重复代理**：通过 `__v_isReactive` 标记判断对象是否已被代理

#### 关键实现
```typescript
const reactiveMap = new WeakMap(); // 缓存已代理的对象

function createReactiveObiect(target) {
  // 非对象直接返回
  if (typeof target !== "object") return target;
  
  // 已被代理直接返回
  if (target[reactiveFalgs.IS_REACTIVE]) return target;
  
  // 检查缓存
  const exitsProxy = reactiveMap.get(target);
  if (exitsProxy) return exitsProxy;
  
  // 创建代理
  let proxy = new Proxy(target, mutableHandlers);
  reactiveMap.set(target, proxy);
  return proxy;
}
```

### 2. 代理处理器 (baseHandle.ts)

#### 核心思路
- **get**：属性读取时进行依赖收集
- **set**：属性修改时触发更新
- **嵌套对象**：属性值为对象时继续代理

#### 关键实现
```typescript
export const mutableHandlers: ProxyHandler<any> = {
  get(target, key, receiver) {
    if (key === reactiveFalgs.IS_REACTIVE) return true;
    
    // 依赖收集
    track(target, key);
    let res = Reflect.get(target, key, receiver);
    
    // 嵌套对象继续代理
    if(typeof target === "object") {
      return reactive(res)
    }
    return res
  },
  
  set(target, key, value, receiver) {
    let oldValue = target[key];
    let result = Reflect.set(target, key, value, receiver);
    
    if (oldValue !== value) {
      // 触发更新
      trigger(target, key, value, oldValue);
    }
    return result;
  },
};
```

### 3. 依赖收集与触发系统 (reactiveEffect.ts)

#### 核心思路
- **targetMap**：WeakMap 结构存储对象 -> 属性 -> effect 的映射关系
- **track**：在属性读取时收集当前激活的 effect
- **trigger**：在属性修改时触发相关的 effects

#### 数据结构
```
targetMap: WeakMap
  └── target: Map
      └── key: Map (dep)
          └── effect: trackId
```

#### 关键实现
```typescript
const targetMap = new WeakMap(); // 存放依赖收集的关系

export function track(target, key) {
  if (activeEffect) {
    let depsMap = targetMap.get(target);
    if (!depsMap) {
      targetMap.set(target, (depsMap = new Map()));
    }
    
    let dep = depsMap.get(key);
    if (!dep) {
      depsMap.set(key, (dep = createDep(() => {
        depsMap.delete(key); // 清理机制
      }, key)));
    }
    
    trackEffect(activeEffect, dep);
  }
}

export function trigger(target, key, newValue, oldValue) {
  const depsMap = targetMap.get(target);
  if (!depsMap) return;
  
  let dep = depsMap.get(key);
  if (dep) {
    triggerEffects(dep);
  }
}
```

### 4. Effect 管理系统 (effect.ts)

#### 核心思路
- **ReactiveEffect 类**：封装用户提供的函数和调度器
- **activeEffect**：全局变量跟踪当前执行的 effect
- **依赖清理**：每次执行前清理过期依赖，避免内存泄漏

#### 执行流程
1. **首次执行**：立即执行一次用户函数
2. **依赖收集**：执行过程中读取的属性会收集当前 effect
3. **触发更新**：依赖属性变化时重新执行 effect

#### 关键实现
```typescript
export let activeEffect; // 当前激活的 effect

class ReactiveEffect {
  _trackId = 0; // 记录执行次数
  deps = []; // 存储依赖
  _deepsLength = 0;
  _running = 0;
  active = true; // 是否响应式
  
  constructor(public fn, public scheduler) {}
  
  run() {
    if (!this.active) {
      return this.fn(); // 非激活状态直接执行
    }
    
    let lastEffect = activeEffect;
    try {
      activeEffect = this;
      preCleanEffect(this); // 清理旧依赖
      this._running++;
      return this.fn(); // 依赖收集
    } finally {
      this._running--;
      postCleanEffect(this); // 清理多余依赖
      activeEffect = lastEffect;
    }
  }
}
```

### 5. 依赖优化机制

#### 问题背景
- 同一个 effect 可能多次访问同一属性
- 属性可能在多个 effect 中被访问
- 需要避免重复收集和及时清理

#### 解决方案
```typescript
export function trackEffect(effect, dep) {
  // 检查是否需要更新依赖
  if (dep.get(effect) !== effect._trackId) {
    dep.set(effect, effect._trackId);
    let oldDep = effect.deps[effect._deepsLength];
    
    if (oldDep !== dep) {
      if (oldDep) {
        cleanDepEffect(oldDep, effect); // 删除旧依赖
      }
      effect.deps[effect._deepsLength++] = dep;
    } else {
      effect._deepsLength++;
    }
  }
}
```

## 执行流程总结

### 初始化阶段
1. 调用 `reactive(obj)` 创建响应式对象
2. 使用 Proxy 包装原对象，设置 get/set 处理器
3. 缓存代理对象到 WeakMap 避免重复创建

### 依赖收集阶段
1. 调用 `effect(fn)` 创建 ReactiveEffect 实例
2. 执行 `effect.run()`，设置 `activeEffect` 为当前 effect
3. 执行用户函数 `fn()`，访问响应式属性
4. 触发 `get` 处理器，调用 `track(target, key)`
5. 建立 target -> key -> effect 的映射关系

### 触发更新阶段
1. 修改响应式对象的属性值
2. 触发 `set` 处理器，调用 `trigger(target, key)`
3. 查找该属性关联的所有 effects
4. 执行 effects 的调度器，重新运行用户函数
5. 完成依赖清理和重新收集

## 设计亮点

### 1. 内存管理
- 使用 WeakMap 避免内存泄漏
- 自动清理不再使用的依赖关系
- 防止重复代理和循环引用

### 2. 性能优化
- 依赖去重，避免重复收集
- 懒加载嵌套对象的代理
- 执行次数跟踪，防止不必要的更新

### 3. 灵活性
- 支持嵌套对象的深度响应
- 可配置的调度器机制
- 完善的错误处理和边界条件

## 踩坑记录与解决方案

### 问题1：重复代理
**问题**：同一个对象被多次调用 reactive() 会创建多个代理
**解决**：使用 WeakMap 缓存已代理的对象，通过 `__v_isReactive` 标记判断

### 问题2：依赖泄漏
**问题**：effect 重新执行时，旧的依赖关系没有被清理
**解决**：每次执行前清理旧依赖，执行后移除多余的依赖关系

### 问题3：嵌套对象处理
**问题**：对象属性值是对象时，需要继续代理
**解决**：在 get 处理器中判断属性值类型，如果是对象则继续调用 reactive()

### 问题4：循环引用
**问题**：对象之间存在循环引用可能导致无限递归
**解决**：通过缓存机制和标记判断，避免重复代理同一对象

## 总结
这个实现完整模拟了 Vue3 响应式系统的核心机制，通过 Proxy + WeakMap + Effect 的组合，实现了高效的依赖收集和触发更新机制。代码结构清晰，考虑了各种边界情况，是一个优秀的响应式系统实现。
