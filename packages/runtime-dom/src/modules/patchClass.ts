export function patchClass(el, value){
    if(value == null){
        // 移除class
        el.removeAttribute('class')
    }else{
        el.setAttribute('class', value)
    }
}