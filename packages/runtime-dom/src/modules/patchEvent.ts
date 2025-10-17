export function patchEvent(el, name, nextValue){
    const invokers = el._vei || (el._vei = {})
    const eventName = name.slice(2).toLowerCase()

    const existingInvoker = invokers[name] // 是否存在同名事件绑定

    // 已有监听且传入新函数 -> 更新
    if (nextValue && existingInvoker) {
        existingInvoker.value = nextValue
        return
    }

    // 没有监听且传入新函数 -> 新增
    if (nextValue) {
        const invoker = (invokers[name] = createInvoker(nextValue))
        el.addEventListener(eventName, invoker)
        return
    }

    // 传入空且之前有监听 -> 移除
    if (!nextValue && existingInvoker) {
        el.removeEventListener(eventName, existingInvoker)
        invokers[name] = undefined as any
    }
    
}

function createInvoker(func){
    const invoker = function (e) {
        invoker.value(e)  
    }
    invoker.value = func // 更改invoker中的value属性可以修改对应的调用函数
    return invoker
}