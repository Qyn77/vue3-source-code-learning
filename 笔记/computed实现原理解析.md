# Computed实现原理解析

## 概述
Computed是Vue3响应式系统中的计算属性API，用于创建基于其他响应式数据的派生值。计算属性具有缓存特性，只有当依赖的响应式数据发生变化时才重新计算，提供了高效的性能优化。

## 核心实现思路

### 1. 基本结构
Computed通过ComputedRefImpl类实现，内部维护以下关键属性：
- `_value`: 缓存的计算结果
- `effect`: 关联的ReactiveEffect实例
- `dep`: 依赖收集容器
- `dirty`: 脏值标记，控制是否需要重新计算

### 2. 创建流程
```typescript
export function computed(getterOrOptions) {
    let onlyGetter = isFunction(getterOrOptions)
    let getter
    let setter
    if (onlyGetter) {
        getter = getterOrOptions
        setter = () => { }
    } else {
        getter = getterOrOptions.get
        setter = getterOrOptions.set
    }
    return new ComputedRefImpl(getter, setter)
}
```

### 3. 核心机制 - 脏值控制
Computed的核心是脏值控制机制，通过`_dirtyLevel`属性管理：
- **Dirty (4)**: 需要重新计算
- **NoDirty (0)**: 使用缓存值

### 4. 依赖收集与触发
**依赖收集（get value()）**：
- 如果当前是脏值，执行effect重新计算
- 收集当前访问的effect作为依赖
- 返回缓存值

**依赖触发（scheduler）**：
- 当依赖的响应式数据变化时触发
- 标记计算属性为脏值
- 触发依赖更新，通知所有收集的effect

### 5. 计算属性也是effect
计算属性本身就是一个特殊的effect：
- 具有完整的依赖收集能力
- 可以收集其他effect作为依赖
- 依赖变化时触发scheduler重新执行

## 核心特点

### 1. 缓存机制
- 非脏值时直接使用缓存结果
- 避免不必要的重复计算
- 显著提升性能

### 2. 懒计算
- 只有在真正访问时才计算
- 避免无效的计算开销
- 按需计算，节省资源

### 3. 自动依赖追踪
- 自动收集getter函数中访问的响应式数据
- 无需手动声明依赖
- 精确的依赖关系管理

### 4. 双向依赖
- 计算属性依赖其他响应式数据
- 计算属性本身也可以被其他effect依赖
- 形成完整的响应式链条

## 工作流程

1. **首次访问**：标记为脏值 → 执行计算 → 缓存结果 → 收集依赖
2. **后续访问**：检查脏值 → 非脏直接使用缓存 → 脏值重新计算
3. **依赖变化**：触发scheduler → 标记为脏值 → 触发依赖更新

## 性能优化策略

### 1. 脏值控制
通过数值级别的脏值控制，避免不必要的计算：
```typescript
public get dirty() {
    return this._dirtyLevel === DirtyLevels.Dirty;
}
```

### 2. 运行状态检查
避免在计算过程中重复触发：
```typescript
if (!effect._running) {
    if (effect.scheduler) {
        effect.scheduler();
    }
}
```

### 3. 精确依赖管理
使用双向记忆机制，确保依赖关系的准确性：
- `_trackId`记录执行次数
- 比较前后依赖差异
- 清理无效依赖

## 使用场景

1. **复杂计算**：基于多个响应式数据的复杂计算
2. **数据转换**：响应式数据的格式转换和派生
3. **性能敏感**：需要避免重复计算的场景
4. **模板渲染**：模板中频繁使用的计算结果

## 与method的区别

| 特性 | computed | method |
|------|----------|--------|
| 缓存 | 有缓存 | 无缓存 |
| 依赖追踪 | 自动追踪 | 手动管理 |
| 性能 | 高性能 | 一般性能 |
| 使用场景 | 派生数据 | 事件处理 |

## 实现亮点

1. **完整的effect体系**：计算属性作为特殊的effect，享有完整的响应式能力
2. **精确的脏值控制**：通过数值级别控制，避免布尔值的局限性
3. **懒加载设计**：按需计算，避免无效开销
4. **双向依赖管理**：既能作为依赖方，也能被其他effect依赖
5. **类型安全**：完整的TypeScript类型支持

## 最佳实践

1. **纯函数getter**：确保getter函数是纯函数，无副作用
2. **避免复杂逻辑**：计算属性中避免过于复杂的业务逻辑
3. **合理使用缓存**：充分利用缓存机制，提升性能
4. **注意循环依赖**：避免计算属性之间的循环依赖