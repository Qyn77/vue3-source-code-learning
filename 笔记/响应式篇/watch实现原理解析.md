# Vue3 Watch 实现原理解析

## 概述

Vue3 的 `watch` 函数是响应式系统的重要组成部分，用于监听数据变化并执行相应的回调函数。本文将深入分析 watch 的实现原理。

## 核心实现思路

### 1. 基本架构

watch 的实现主要依赖于以下几个核心模块：

- **ReactiveEffect**: 响应式副作用类，负责依赖收集和触发更新
- **track/trigger**: 依赖收集和触发更新的核心函数
- **traverse**: 深度遍历函数，用于处理 deep watch 场景

### 2. 实现流程

#### 2.1 入口函数

```typescript
export function watch(source, cb, options = {} as any) {
  return doWatch(source, cb, options);
}
```

#### 2.2 核心逻辑 doWatch

```typescript
function doWatch(source, cb, { deep }) {
  // 1. 创建响应式 getter 函数
  const reactiveGetter = (source) => {
    return traverse(source, deep === false ? 1 : undefined);
  };
  
  // 2. 创建 getter 函数
  let getter = () => reactiveGetter(source);
  let oldValue;
  
  // 3. 创建 job 函数，在数据变化时执行
  const job = () => {
    const newValue = effect.run()
    cb(newValue, oldValue)
    oldValue = newValue
  }
  
  // 4. 创建 ReactiveEffect 实例
  const effect = new ReactiveEffect(getter, job);
  
  // 5. 首次执行，获取初始值
  oldValue = effect.run()
}
```

### 3. 深度遍历实现

#### 3.1 traverse 函数

```typescript
function traverse(source, depth, currentDepth = 0, seen = new Set()) {
  if (!isObject(source)) return source
  
  if (seen.has(source)) {
    return source
  }
  seen.add(source)
  
  if (depth) {
    if (depth <= currentDepth) {
      return source
    }
    currentDepth++
  }
  
  for (let key in source) {
    traverse(source[key], depth, currentDepth, seen)
  }
  return source
}
```

#### 3.2 关键点说明

- **循环引用处理**: 使用 `seen` Set 来避免循环引用导致的无限递归
- **深度控制**: 通过 `depth` 和 `currentDepth` 参数控制遍历深度
- **依赖收集**: 在遍历过程中会触发属性的 getter，从而完成依赖收集

### 4. 依赖收集机制

#### 4.1 track 函数

```typescript
export function track(target, key) {
  if (activeEffect) {
    let depsMap = targetMap.get(target);
    if (!depsMap) {
      targetMap.set(target, (depsMap = new Map()));
    }
    
    let dep = depsMap.get(key);
    if (!dep) {
      depsMap.set(key, (dep = createDep(() => {
        depsMap.delete(key);
      }, key)));
    }
    
    trackEffect(activeEffect, dep);
  }
}
```

#### 4.2 trigger 函数

```typescript
export function trigger(target, key, newValue, oldValue) {
  const depsMap = targetMap.get(target);
  if (!depsMap) return;
  
  let dep = depsMap.get(key);
  if (dep) {
    triggerEffects(dep);
  }
}
```

### 5. ReactiveEffect 类

#### 5.1 核心属性

```typescript
export class ReactiveEffect {
  _trackId = 0;        // 记录当前 effect 执行次数
  deps = [];           // 存储依赖关系
  _deepsLength = 0;    // 依赖长度
  _running = 0;        // 是否正在执行
  _dirtyLevel = DirtyLevels.Dirty;  // 脏值控制
  public active = true; // 是否激活
}
```

#### 5.2 run 方法

```typescript
run() {
  this._dirtyLevel = DirtyLevels.NoDirty
  
  if (!this.active) {
    return this.fn();
  }
  
  let lastEffect = activeEffect;
  try {
    activeEffect = this;
    preCleanEffect(this);
    this._running++;
    return this.fn(); // 依赖收集
  } finally {
    this._running--;
    postCleanEffect(this);
    activeEffect = lastEffect;
  }
}
```

### 6. 使用示例

```typescript
const state = reactive({ name: "张三", age: 18 })

watch(state, (newVal, oldVal) => {
  console.log("old", oldVal);
  console.log("new", newVal);
});

// 修改属性，触发 watch
setTimeout(() => {
  state.name = "李四";
}, 1000);
```

## 修复的关键问题

### 1. 拼写错误修复

- `reactiveFalgs` → `reactiveFlags`
- `createReactiveObiect` → `createReactiveObject`

### 2. 逻辑问题修复

- **traverse 函数**: 添加 `seen.add(source)` 正确处理循环引用
- **reactiveGetter**: 添加返回值，确保依赖收集正常进行
- **代码清理**: 移除调试代码，优化代码结构

### 3. 依赖收集优化

- 确保在首次执行时正确收集所有依赖
- 在数据变化时正确触发回调函数
- 正确处理深度监听场景

## 总结

Vue3 的 watch 实现通过 ReactiveEffect 类和依赖收集机制，实现了高效的数据监听功能。核心思路是：

1. 创建 ReactiveEffect 实例，绑定 getter 和 scheduler
2. 首次执行 getter 收集依赖
3. 当依赖数据变化时，执行 scheduler 触发回调
4. 通过 traverse 函数支持深度监听

这种设计使得 watch 能够精确追踪依赖，并在数据变化时高效地执行回调函数。