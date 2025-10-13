import { DirtyLevels } from "./constants";

/**
 *  默认情况下我们提供一个方法，用户提供一个执行函数，我们会根据这个执行函数创建出一个响应的 effect
 *  响应的 effect 默认会先执行一次，当函数的数据变化后，会重新执行 effect
 *
 *  默认先执行：先判断状态，如果是非激活状态，直接执行什么都不做，不需要做依赖收集
 *             如果是激活状态，就先把自己放到 “ 全局 ”， 这样的话我们函数执行的属性就能找到这个 effect
 *            等函数执行结束之后就将其进行销毁，这样在 effect 外部访问的属性就不会收集到这个 effect
 */
export function effect(fn, options?) {
  // 创建一个effect，只要依赖的属性变化了就要执行回调
  const _effect = new ReactiveEffect(fn, () => {
    _effect.run();
  });
  _effect.run();
}

export let activeEffect;
function preCleanEffect(effect) {
  effect._deepsLength = 0;
  effect._trackId++; // 每次执行id都是+1，如果同一个effect执行，id就是相同的
}
function postCleanEffect(effect) {
  if (effect.deps.length > effect._deepsLength) {
    for (let i = effect._deepsLength; i < effect.deps.length; i++) {
      cleanDepEffect(effect.deps[i], effect); // 删除映射表中对应的effect
    }
    effect.deps.length = effect._deepsLength;
  }
}
export class ReactiveEffect {
  _trackId = 0; // 用于记录当前的effect执行了几次
  deps = [];
  _deepsLength = 0;
  _running = 0;
  _dirtyLevel = DirtyLevels.Dirty; // 脏值 控制计算属性
  public active = true; // 创建的 effect 是响应式的
  // fn 用户编写的函数
  // 如果fn中依赖的数据发生变化之后，需要重新调用 --> run()
  constructor(public fn, public scheduler) {}

  public get dirty() {
    // 对外暴露布尔语义，内部存储仍使用数值 _dirtyLevel
    return this._dirtyLevel === DirtyLevels.Dirty;
  }

  public set dirty(level) {
    this._dirtyLevel = level ? DirtyLevels.Dirty : DirtyLevels.NoDirty
  }

  run() {
    // 每次执行之后都让脏值变成不脏
    this._dirtyLevel = DirtyLevels.NoDirty

    // 让 fn 执行
    if (!this.active) {
      return this.fn(); // 不是激活的，执行后不做额外的处理
    }
    // 这里我们为了保证后面依赖收的时候一直是自己，所以我们先把父级进行存储，把自己暴露出去，等到执行结束之后再把父级返回
    let lastEffect = activeEffect;
    try {
      activeEffect = this;
      // effect 重新执行之前需要将上一次的依赖清空
      preCleanEffect(this);
      this._running++;
      return this.fn(); // 依赖收集 --> state.name  state.age
    } finally {
      this._running--;
      postCleanEffect(this);
      activeEffect = lastEffect;
    }
  }

  stop() {
    if(this.active){
      this.active = false;
      preCleanEffect(this)
      postCleanEffect(this)
    }
  }
}

// 双向记忆
// 1* _trackId 用户记录i执行次数（防止一个书信在当前effect中多次依赖收集）只收集一次
// 2* 拿到上一次依赖的最后一个和这次的进行比较

function cleanDepEffect(dep, effect) {
  dep.delete(effect);
  if (dep.size === 0) {
    dep.cleanup(); // 如果map为空则删除这个属性
  }
}
export function trackEffect(effect, dep) {
  //   dep.set(effect, effect._effect);
  //   effect.deps[effect._deepsLength++] = dep;
  // 需要重写去收集依赖，将不需要的移除掉
  if (dep.get(effect) !== effect._trackId) {
    dep.set(effect, effect._trackId); // 更新id
    let oldDep = effect.deps[effect._deepsLength];
    // 如果没有存过
    if (oldDep !== dep) {
      if (oldDep) {
        // 删除旧值
        cleanDepEffect(oldDep, effect);
      }
      effect.deps[effect._deepsLength++] = dep;
    } else {
      effect._deepsLength++;
    }
  }
}

export function triggerEffects(dep) {
  for (const effect of dep.keys()) {
    // 无论当前是否脏，触发更新时都需要标记为脏并执行调度器
    effect.dirty = true

    if (!effect._running) {
      if (effect.scheduler) {
        // 如果不是正在执行才能执行
        effect.scheduler();
      }
    }
  }
}
