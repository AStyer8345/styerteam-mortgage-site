/* Advisor worksheets. All amounts are local, never added to the referral form. */
(function () {
  'use strict';
  const el = id => document.getElementById(id);
  const testing = typeof document==='undefined' && typeof module!=='undefined' && module.exports;
  const area = !testing && el('fa-work');
  if (!area && !testing) return;
  const referral=!testing && document.querySelector('form[name="advisor-client-scenario"]');
  if(referral){
    const follow=el('a-follow'),phone=el('a-phone');
    function syncPhone(){
      const needed=follow.value!=='Email';
      el('a-callback').style.display=needed?'':'none';
      phone.disabled=!needed;
      phone.required=needed;
      // A phone or text follow-up needs the same contact consent as every other form.
      const consent=el('a-consent');
      if(consent){el('a-consent-row').style.display=needed?'':'none';consent.required=needed;consent.disabled=!needed;if(!needed)consent.checked=false;}
      const number=phone.value.trim();
      const valid=/^\+?[0-9(). \-]+$/.test(number) && /^1?\d{10}$/.test(number.replace(/\D/g,''));
      phone.setCustomValidity(needed && number && !valid?'Enter a 10-digit phone number, with area code.':'');
    }
    follow.addEventListener('change',syncPhone);
    phone.addEventListener('input',syncPhone);
    window.addEventListener('pageshow',syncPhone);
    referral.addEventListener('submit',event=>{
      syncPhone();
      if(!referral.reportValidity()){event.preventDefault();event.stopPropagation()}
    });
    referral.addEventListener('formdata',event=>{
      const data=event.formData;
      // The legacy hidden default must not override the advisor's selection.
      data.set('partner_role',el('a-role').value);
      data.set('first_name',el('a-name').value.trim());
      if(!data.has('include_referrer_in_follow_up')) data.set('include_referrer_in_follow_up','no');
      if(follow.value==='Email') data.delete('phone');
    });
    syncPhone();
  }
  const cash = n => new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0}).format(Math.round(n) || 0);
  const money = (name, example, min=0) => [name, '$', example, min, 1000000000];
  const rate = (name, example) => [name, '%', example, 0, 100];
  const months = (name, example) => [name, 'mo', example, 1, 600];
  const current = [money('Principal balance',400000,1),rate('Current rate',6.5),months('Months left',240)];
  const duration = n => n===1?'1 month':n+' months';
  const horizon = months('Compare after',36);
  const definitions = {
    refi: {
      title:'Will refinancing pay off before the move?',
      guide:'Compare the current loan with two fixed-rate quotes. Use the same principal for all three. Enter net costs paid in cash, excluding escrow deposits.',
      inputs:[...current,horizon,rate('Rate for same payoff date',6),money('Same date costs',6500),rate('New term rate',6),months('New term length',360),money('New term costs',6500)],
      note:'Fixed, fully amortizing loans. No cash out, financed fees, prepayments or mortgage insurance. Include insurance differences separately using the PDF. Costs are nominal, before tax.',
      read:'fa-sell',
      compute([b,r,n,h,r1,f1,r2,n2,f2]) {
        const paths=[loan(b,r,n,h),loan(b,r1,n,h,f1),loan(b,r2,n2,h,f2)];
        const names=['Keep loan','Same payoff','New term'];
        const delta=paths[2].cost-paths[0].cost;
        const line=compare(delta,'new term','keeping the loan');
        return outcome('Cost through month '+h,names,paths,line)+
        '<p>New term vs. keeping the loan</p>'+rows([['Monthly P&I change',signed(paths[2].p-paths[0].p)],['Debt difference at month '+h,signed(paths[2].left-paths[0].left)],['Cost difference incl. fees',signed(delta)]]);
      }
    },
    recast:{
      title:'What changes after a lump sum?',
      guide:'Compare leaving the loan alone, paying extra principal at the existing payment and recasting the lower balance. Confirm recast availability with the servicer.',
      inputs:[...current,horizon,money('Lump sum',85000,1),money('Recast fee',300)],
      note:'Assumes an immediate principal reduction and, if approved, a recast at the same fixed rate and maturity. The lump sum reduces debt and is excluded from borrowing cost. No opportunity cost or tax effects.',
      read:'fa-sell',
      compute([b,r,n,h,l,f]){
        if(l>=b) return warn('For a recast, enter a lump sum below the outstanding principal. A full payoff leaves no balance to recast.');
        const base=loan(b,r,n,h), extra=loan(b-l,r,n,h,0,base.p), fresh=loan(b-l,r,n,h,f);
        return outcome('Cost through month '+h,['Keep loan','Pay down¹','Recast'],[base,extra,fresh],
          'A recast reduces monthly principal and interest by '+cash(base.p-fresh.p)+' compared with the original loan.')+
          '<p>¹ Pay down assumes the client continues paying the original amount until payoff. The final payment can be smaller.</p>'+
          rows([['Cash needed for recast',cash(l+f)],['Payoff with original payment',duration(extra.end)],['Recast payoff',duration(n)]]);
      }
    },
    equity:{
      title:'Keep the first mortgage or replace it?',
      guide:'Check the Texas 80% limit first. To compare fixed loans, enter one existing purchase mortgage and the same net cash for both options.',
      inputs:[money('Homestead value',750000,1),money('First lien balance',475000,1),money('New cash needed',100000,1),horizon,rate('First lien rate',3.5),months('First months left',252),rate('Second lien rate',9),months('Second term',180),money('Second costs',2500),rate('Cash-out rate',6.5),months('Cash-out term',360),money('Cash-out costs',6000)],
      note:'Assumes one non-equity first lien, no other liens, eligible financing and costs paid separately. The ceiling is a screen, not approval. Excludes variable HELOCs, insurance, escrow and the tax impact of the use of proceeds.',
      read:'fa-cash',
      compute([v,b,l,h,r,n,s,t,f,u,m,g]){
        const gap=Math.floor(v*80+1e-6)/100-b;
        let first=summary('Texas equity room before costs',cash(Math.max(0,gap)), '80% of value less existing secured principal.');
        if(l!=null && l>gap+1e-7) return first+warn('Requested cash exceeds the available room by '+cash(l-Math.max(0,gap))+'. Confirm valuation and outstanding liens.');
        if([l,h,r,n,s,t,f,u,m,g].includes(null))return first+'<p>Complete the loan details for the cost comparison.</p>';
        const a=loan(b,r,n,h),d=loan(l,s,t,h,f),z=loan(b+l,u,m,h,g);
        const combo={p:a.p+d.p,left:a.left+d.left,cost:a.cost+d.cost};
        return first+outcome('Cost through month '+h,['First + second','Cash out'],[combo,z],compare(z.cost-combo.cost,'cash-out refinance','keeping the first and adding a second'));
      }
    },
    retire:{
      title:'How much income could eligible assets support?',
      guide:'Use the Fannie Mae employment-related asset calculation only after checking account access, ownership and loan purpose. Enter zero when no deduction applies.',
      inputs:[money('Eligible assets',1000000,1),money('Applicable penalties',0),money('Down payment & costs',75000),money('Required reserves',25000),months('Loan term',360),money('Income gap per month',3000)],
      note:'For eligible purchases and limited cash-out refinances on primary and second homes. An account must have unrestricted access and no distributions set up or insufficient distributions to qualify. Do not count the same assets twice. Underwriting verifies the calculation.',
      read:'fa-ira',
      compute([a,p,d,r,n,g]){
        const net=a-p-d-r;
        if(net<0) return warn('Deductions exceed eligible assets by '+cash(-net)+'. Review the source of funds.');
        const m=net/n;
        return summary('Monthly qualifying income estimate',cash(m), 'This calculation does not set a withdrawal amount.')+
          rows([['Eligible starting amount',cash(a)],['Total deducted',cash(p+d+r)],['Net assets',cash(net)],['Divisor',duration(n)],['Monthly gap remaining',cash(Math.max(0,g-m))]])+
          '<p>Compare this amount with documented retirement distributions. The two methods use different eligibility tests.</p>';
      }
    }
  };
  // Iterate in full precision to stop at maturity, including a smaller final installment.
  function loan(start,apr,term,h,fees=0,payment){
    const i=apr/1200;
    const p=payment!=null ? Math.min(payment,start*(1+i)) : (i ? start*i/(-Math.expm1(-term*Math.log1p(i))) : start/term);
    let left=start, cost=fees, end=0, atDate=0;
    for(let j=1;j<=term && left>1e-6;j++){
      const interest=left*i;
      left=j===term ? 0 : Math.max(0,left+interest-p);
      if(j<=h){cost+=interest;atDate=left}
      end=j;
    }
    return {p,cost,left:atDate,end};
  }
  function signed(n){return (Math.round(n)>0?'+':'')+cash(n)}
  function compare(d,what,base){
    return Math.round(Math.abs(d))===0 ? 'Both costs are equal to the nearest dollar.' :
      'The '+what+' costs '+cash(Math.abs(d))+(d>0?' more':' less')+' than '+base+' over this period.';
  }
  function warn(t){return '<p class="fa-error">'+t+'</p>'}
  function rows(list){return '<dl>'+list.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'}
  function summary(k,v,t){return '<div class="fa-label">'+k+'</div><strong class="fa-big">'+v+'</strong><p>'+t+'</p>'}
  function outcome(label,names,paths,caption){
    const max=Math.max(1,...paths.map(o=>o.cost));
    return '<div class="fa-label">'+label+'</div>'+paths.map((o,j)=>
     '<div class="fa-bar"><span>'+names[j]+'</span><b>'+cash(o.cost)+'</b></div><div class="fa-track"><i style="width:'+100*o.cost/max+'%"></i></div>').join('')+
     '<p><strong>'+caption+'</strong></p><table><caption>Interest and net fees shown above. P&amp;I means principal and interest.</caption><thead><tr><th>Option</th><th>Initial P&amp;I</th><th>Debt left</th></tr></thead><tbody>'+
     paths.map((o,j)=>'<tr><th scope="row">'+names[j]+'</th><td>'+cash(o.p)+'</td><td>'+cash(o.left)+'</td></tr>').join('')+'</tbody></table>';
  }
  if(testing){module.exports=definitions;return}
  const states={};
  function render(k){
    const def=definitions[k];
    const state=states[k]??={values:def.inputs.map(()=>''),example:false};
    document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===k)));
    area.innerHTML='<h3>'+def.title+'</h3><p class="fa-lead">'+def.guide+'</p><div class="fa-split"><div><div class="fa-controls"><button type="button" data-demo>Use hypothetical example</button><button type="button" data-clear>Clear</button></div><button type="button" class="fa-skip-result" hidden>See results ↓</button><div class="fa-grid">'+
       def.inputs.map(([label,suffix],i)=>'<label>'+label+'<span><input autocomplete="off" type="text" aria-label="'+label+' ('+suffix+')" inputmode="'+(suffix==='mo'?'numeric':'decimal')+'" maxlength="24" placeholder="—"><em>'+suffix+'</em></span></label>').join('')+
       '</div></div><div class="fa-answer" tabindex="-1" role="status" aria-live="polite" aria-atomic="true"></div></div><p class="fa-note-small">'+def.note+' <a href="#'+def.read+'">See planning notes ↓</a></p>';
    const inputs=[...area.querySelectorAll('input')], out=area.querySelector('.fa-answer');
    const skip=area.querySelector('.fa-skip-result');
    skip.onclick=()=>{out.focus({preventScroll:true});out.scrollIntoView({block:'start'})};
    function refresh(){
      let err='';
      const nums=inputs.map((e,i)=>{
        const [name,unit,,lo,hi]=def.inputs[i]; const typed=e.value.trim();
        const raw=unit==='$'?typed.replace(/^\$\s*/, ''):unit==='%'?typed.replace(/\s*%$/, ''):typed;
        const v=Number(raw.replaceAll(',',''));
        const bad=typed!=='' && (!/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(raw) || v<lo || v>hi || (unit==='mo'&&!Number.isInteger(v)));
        e.setAttribute('aria-invalid',String(bad));
        if(bad&&!err)err='Check '+name.toLowerCase()+'. Enter '+(unit==='mo'?'whole months from 1 to 600':unit==='%'?'a rate from 0 to 100':'an amount from '+cash(lo)+' to '+cash(hi))+'.';
        return raw===''?null:v;
      });
      const partial=k==='equity' && nums[0]!==null && nums[1]!==null;
      const ready=!nums.includes(null)||partial;
      out.innerHTML=(state.example?'<small>Hypothetical inputs · No loan offer</small>':'')+(err?warn(err):ready?def.compute(nums):
        '<div class="fa-label">Your comparison</div><h4>'+({refi:'Look beyond the monthly payment.',recast:'Check the payment and the payoff date.',equity:'Start with the available equity.',retire:'Start with net eligible assets.'})[k]+'</h4><p>'+({refi:'Compare interest and fees alongside the balance due at sale. Extending the loan can lower the bill while leaving more debt.',recast:'A principal payment can shorten the loan. An approved recast spreads the new balance over the remaining term.',equity:'Enter the home value and balance to see the 80% ceiling. Add loan details to compare total costs.',retire:'See what remains after closing funds, penalties and reserves, then compare it with the monthly income gap.'})[k]+'</p><p>Enter your figures or choose the hypothetical example.</p>');
      skip.hidden=!ready && !err;
      el('fa-print').disabled=!!err||!ready||!!out.querySelector('.fa-error');
    }
    inputs.forEach((e,i)=>{e.value=state.values[i];e.addEventListener('input',()=>{state.values[i]=e.value;refresh()})});
    area.querySelector('[data-demo]').onclick=()=>{state.example=true;inputs.forEach((e,i)=>state.values[i]=e.value=String(def.inputs[i][2]));refresh()};
    area.querySelector('[data-clear]').onclick=()=>{state.example=false;inputs.forEach((e,i)=>state.values[i]=e.value='');refresh();inputs[0].focus()};
    refresh();
  }
  document.querySelectorAll('[data-tool],[data-pick]').forEach(btn=>btn.addEventListener('click',()=>render(btn.dataset.tool||btn.dataset.pick)));
  render('refi');
  let previous;
  function printView(id){
    previous=[...el('advisor-guide').querySelectorAll('details')].map(d=>[d,d.open]);
    if(id==='advisor-guide') previous.forEach(([d])=>d.open=true);
    document.body.dataset.faPrint=id;
    window.print();
  }
  window.addEventListener('afterprint',()=>{delete document.body.dataset.faPrint;previous?.forEach(([d,v])=>d.open=v);previous=null});
  el('fa-print').onclick=()=>printView('advisor-tools');
  el('fa-guide-print').onclick=()=>printView('advisor-guide');
})();
