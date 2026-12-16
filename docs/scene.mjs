import {roll} from './dice.mjs'
const main=document.querySelector('main')
function scene(story, options={}, note=''){
  main.replaceChildren()
  function add(tag,text){
    const el=document.createElement(tag)
    el.textContent=text
    main.append(el)
    return el
  }
  add('p',story)
  if(note)add('aside',note)
  for(const [name,action] of Object.entries(options))add('button',name).onclick=action
}
function enter(noisy){
  scene(noisy?'La porta cede con un boato. Dalla sala allagata una voce risponde: «Chi va là?»':'La porta scivola senza rumore. Oltre la soglia, un custode dorme accanto a una barca.',{},'Obiettivo raggiunto · Siete entrati nella cripta. Fine della prima scena.')
}
function key(){
  scene('Sotto la pietra trovate una chiave di bronzo. Il simbolo sulla chiave combacia con la serratura.',{'Usa la chiave':()=>enter(false)},'Quando il risultato è certo, puoi agire senza tirare.')
}
function check(search){
  const bonus=search?3:2
  function resolve(n){
    const ok=n+bonus>=12
    const result=n+' + '+bonus+' = '+(n+bonus)+' · '+(ok?'Successo':'Prova fallita')+' (difficoltà 12)'
    if(search && ok)scene('Le impronte si fermano davanti a una pietra mobile.',{'Solleva la pietra':key},result)
    else if(ok)scene('Spingi con la spalla. I cardini si spezzano.',{'Varca la soglia':()=>enter(true)},result)
    else scene('Il rumore dei tuoi passi si fa vuoto vicino al muro. Una pietra oscilla sotto il tuo piede.',{'Esamina la pietra':key},result+'. La porta resta chiusa, ma hai un nuovo indizio.')
  }
  scene(search?'Segui le impronte nella polvere.':'Provi ad aprire la porta con la forza.',{'Tira il d20':()=>resolve(roll(1,20).total)},'Tira un dado a 20 facce. Aggiungi '+bonus+' per '+(search?'Indagare':'Forza')+'. Con 12 o più riesci.')
  main.insertAdjacentHTML('beforeend','<form><label>Oppure usa il tuo dado <input required type="number" min="1" max="20" step="1" placeholder="1–20"></label><button>Conferma tiro</button></form>')
  main.querySelector('form').onsubmit=e=>{e.preventDefault();resolve(e.target.querySelector('input').valueAsNumber)}
}
scene('La marea sale. Dovete entrare nella cripta prima che l’acqua sommerga i gradini. Una porta di bronzo vi sbarra il passo. Impronte bagnate costeggiano il muro. Cosa fai?',{'Segui le impronte':()=>check(true),'Forza la porta':()=>check(false)})
