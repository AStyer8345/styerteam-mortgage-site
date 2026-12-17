(()=>{
 const card=document.querySelector('.tr-tool'), mode=card.dataset.mode, inputs=[...card.querySelectorAll('input')], result=card.querySelector('output');
 const dollars=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
 const initial=result.textContent;
 function draw(){
 if(inputs.some(el=>!el.validity.valid||el.valueAsNumber>1e9)){result.textContent='Check your entries. Use nonnegative numbers and whole months.';return}
 if(inputs.some(el=>el.value==='')){result.textContent=initial;return}
 const [a,b,c,d,e,f]=inputs.map(el=>el.valueAsNumber);
 if(mode==='0'){
 const x=(a+b)/12+c,y=(d+e)/12+f;
 result.textContent='Monthly costs before principal and interest · A '+dollars(x)+' · B '+dollars(y)+' · Difference '+dollars(Math.abs(x-y));
 }else if(mode==='1'){
 result.textContent='Combined premiums · '+dollars(a+b+c)+' per year · '+dollars((a+b+c)/12)+' per month';
 }else{
 result.textContent=c===0?'No overlapping months.':'Combined housing costs · '+dollars(a+b)+' per month · '+dollars((a+b)*c)+' over the overlap, including '+dollars(a*c)+' for the current home.';
 }}
 inputs.forEach(el=>el.addEventListener('input',draw));
 card.querySelector('button').onclick=()=>{inputs.forEach(el=>el.value='');draw();inputs[0].focus()};
 draw();
})();