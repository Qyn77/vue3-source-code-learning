import { isFunction } from "@vue/shared";
import { ReactiveEffect } from "./effect";
import { trackRefValue, triggerRefValue} from "./ref";
import { DirtyLevels } from "./constants";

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
    return new ComputedRefImpl(getter, setter)  // 计算属性ref
}

class ComputedRefImpl {
    public _value; // 保存老值
    public effect; // 保存计算属性对应的effect
    public dep
    
    constructor(getter, public setter) {
        // 我们需要创建一个effect来管理当前计算属性的 dirty 属性
        this.effect = new ReactiveEffect(
            () => {
                return getter() // 正确调用getter函数
            },
            // 计算属性依赖的值变化了，我们应该触发effect重新执行
            () => {
                // 无论当前是否脏，都需要触发更新
                this.effect.dirty = true // 标记为脏，需要重新计算
                triggerRefValue(this)  // 触发依赖更新
            }
        )
        this.effect.computed = this // 标记这是一个计算属性的effect
    }
    
    get value() {
    
        // 如果计算属性是脏的，我们需要重新执行effect
        if (this.effect.dirty) {
            this._value = this.effect.run()
        }
        trackRefValue(this) // 收集依赖
        return this._value
    }
    
    set value(value) {
        // 这个就是ref的setter 
        this.setter(value)
    }
}
