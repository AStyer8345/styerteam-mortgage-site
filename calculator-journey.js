(function(){
 'use strict';
 var dscr=!!document.getElementById('dscr-calculator');var kind=dscr?'dscr':'refinance';
 var key='styer:calculator-review';
 var ids=dscr?{price:'dscr-price',down:'dscr-down',rate:'dscr-rate',years:'dscr-term',tax:'dscr-tax',ins:'dscr-ins',hoa:'dscr-hoa',rent:'dscr-rent'}:{balance:'balance',currentRate:'current-rate',currentYears:'current-term',newRate:'new-rate',newYears:'new-term',costs:'costs'};
 var actions=document.querySelector('[data-calculator-actions]');if(!actions)return;
 var status=document.createElement('p');status.className='experience-calculator-error';status.setAttribute('role','status');actions.after(status);
 function field(id){return document.getElementById(id+'-exact')||document.getElementById(id);}
 function snapshot(){var inputs={};Object.keys(ids).forEach(function(k){var input=field(ids[k]);if(input.getAttribute('aria-invalid')==='true')throw new Error('Correct the highlighted number before sending this calculation.');var raw=String(input.value==null?'':input.value).replace(/[$,]/g,'').trim();if(dscr&&k==='rate'&&raw==='')throw new Error('Enter the interest rate from your lender\'s written quote before sending this calculation.');inputs[k]=Number(raw);});if(dscr)inputs.downMode=document.getElementById('dscr-down-pct-btn').classList.contains('is-active')?'pct':'dollar';return window.StyerAnalysis.normalize({kind:kind,at:Date.now(),inputs:inputs});}
 function restore(a){if(a.kind!==kind)return;Object.keys(ids).forEach(function(k){var input=field(ids[k]);input.value=a.inputs[k];input.dispatchEvent(new Event('input',{bubbles:true}));});if(dscr){document.getElementById(a.inputs.downMode==='pct'?'dscr-down-pct-btn':'dscr-down-dollar-btn').click();document.getElementById('dscr-down').value=a.inputs.down;document.getElementById('dscr-down').dispatchEvent(new Event('input',{bubbles:true}));}document.getElementById(dscr?'dscr-term':'new-term').dispatchEvent(new Event('change',{bubbles:true}));}
 var params=new URLSearchParams(location.search);
 if(params.get('restore')==='review'){try{var saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved)restore(window.StyerAnalysis.normalize(saved));}catch(_){status.textContent='The previous numbers could not be restored. You can still enter new estimates.';}}
 function transfer(destination,storageKey){try{var a=snapshot();sessionStorage.setItem(storageKey,JSON.stringify(a));if(window.top&&window.top!==window)window.top.location.href=destination;else location.href=destination;}catch(error){status.textContent=error instanceof DOMException?'Your browser cannot carry these numbers to the next page. Allow site storage, or contact Adam with your estimates.':error.message;}}
 document.querySelectorAll('[data-review-calculator]').forEach(function(link){link.addEventListener('click',function(e){e.preventDefault();transfer(dscr?'/investor-loans.html?goal=Invest&context=calculator#scenario-review':'/contact.html?goal=Refinance&context=calculator#contact-form',key);});});
 var save=document.querySelector('[data-save-analysis]');if(save)save.addEventListener('click',function(){transfer('/saved-analysis.html','styer:analysis-to-save');});
})();
