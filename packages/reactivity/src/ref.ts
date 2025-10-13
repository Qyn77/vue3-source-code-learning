import { trackEffect, triggerEffects } from "./effect";
import { toReactive } from "./reactive";
import { createDep } from "./reactiveEffect";
import { activeEffect } from "./effect";
export function ref(value) {
    return createRef(value)
}

function createRef(value) {
    return new RefImpl(value)
}

class RefImpl {
    public _v_isRef = true // 增加ref标识
    public _value; // 用来保存 ref 的值
    public dep // 用于收集对应的effect
    constructor(public rawValue) {
        this._value = toReactive(rawValue)
        // 这里的rawValue 是用户传递的值，我们需要把这个值转换成响应式对象，这样才能进行依赖收集
    }

    get value() {
        // 收集依赖
        trackRefValue(this)
        return this._value
    }
    set value(newValue) {
        if (newValue !== this.rawValue) {
            this.rawValue = newValue // 更新值
            this._value = newValue
            triggerRefValue(this)
        }

    }
}

export function trackRefValue(ref) {
    if (activeEffect) {
        if (!ref.dep) {
            ref.dep = createDep(() => { ref.dep = undefined }, 'ref')
        }
        trackEffect(activeEffect, ref.dep)
    }
}
export function triggerRefValue(ref) {
    let dep = ref.dep
    if (dep) {
        triggerEffects(dep)  // 触发依赖更新
    }
}

// toref 将一个对象的属性转换成ref
// 1* 创建一个对象，这个对象的value属性是用户传递的值


export function toRef(object, key) {
    return new ObjectRefImpl(object, key)
}

class ObjectRefImpl {
    public _v_isRef = true // 增加ref标识
    constructor(public _object, public _key) {

    }

    get value() {
        return this._object[this._key]
    }

    set value(newValue) {
        this._object[this._key] = newValue
    }

}

//  toRefs 将对象的属性转换成ref
// 1* 创建一个新的对象
// 2* 将对象的属性转换成ref
// 3* 将ref的值赋值给新的对象
// 4* 返回新的对象
export function toRefs(object) {
    const ret = {}
    for (const key in object) {   // 遍历，挨个属性调用ref
        ret[key] = toRef(object, key)
    }
    return ret
}

export function proxyRefs(objectWithRef) {
    return new Proxy(objectWithRef, {
        get(target, key, receiver) {
            let r = Reflect.get(target, key, receiver)
            if (r && r._v_isRef) {
                return r.value  // 如果这个值是ref，则返回ref的value
            }
            return r
        },
        set(target, key, value, receiver) {
            const oldValue = target[key]
            if(oldValue !== value) {
                if(oldValue && oldValue._v_isRef) { // 如果旧值是ref，需要.value
                    oldValue.value = value
                    return true
                }
                return Reflect.set(target, key, value, receiver)
            }
           
        }
    })
}

export function isRef(value){
  return  !!(value && value._v_isRef)
}