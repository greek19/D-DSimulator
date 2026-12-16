import test from 'node:test'
import assert from 'node:assert/strict'

// Lightweight DOM substitute for the scene controller.
for (const [action, value] of [[0,9],[1,10],[0,1],[1,1],[0,null]]) {
  test('azione '+action+' tiro '+(value??'digitale'),async t=>{
    const nodes=[], form={}
    const main={
      replaceChildren(){nodes.length=0},
      append(el){nodes.push(el)},
      insertAdjacentHTML(){},
      querySelector(){return form}
    }
    globalThis.document={querySelector:()=>main,createElement:tag=>({tag})}
    t.after(()=>delete globalThis.document)
    await import('./docs/scene.mjs?case='+action+'-'+value)
    const click=(i=0)=>nodes.filter(el=>el.tag==='button')[i].onclick()
    click(action)
    if(value===null)click()
    else form.onsubmit({preventDefault(){},target:{querySelector:()=>({valueAsNumber:value})}})
    assert.match(nodes[1].textContent,/difficoltà 12/)
    if(value!==null)assert.match(nodes[1].textContent,value===1?/fallita/:/Successo/)
    click()
    const noisy=action===1 && value===10
    if(!noisy)click()
    assert.match(nodes[0].textContent,noisy?/boato/:/dorme/)
  })
}
