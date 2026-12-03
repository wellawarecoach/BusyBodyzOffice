import { mountFinancialWorkspace } from "./financial.js";

export function invoicesPage() {
  return `
        <section class="page-card">
            <h3>Invoice Workspace</h3>

            <p>
                Choose the main folder where BusyBodyzOffice will
                store client invoice folders and PDF files.
            </p>

            <button
                id="choose-invoice-folder"
                class="primary-btn"
                type="button"
            >
                Choose Invoice Folder
            </button>

            <p id="invoice-folder-status">
                No invoice folder selected.
            </p>
        </section>

        <section class="page-card">
            <h3>Create Client Folder</h3>

            <p>
                Enter the client’s name to create their invoice
                folder.
            </p>

            <label for="invoice-client-name">
                Client name
            </label>

            <input
                id="invoice-client-name"
                type="text"
                placeholder="Example: Jane Smith"
                autocomplete="off"
            />

            <button
                id="create-client-folder"
                class="primary-btn"
                type="button"
            >
                Create Client Folder
            </button>

            <p id="client-folder-status"></p>
        </section>
    `;
}
// Batch 21 — invoice workspace, retaining existing folder controls.
const esc21=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash21=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
const today21=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
export async function initializeInvoiceLedger(){
 const root=document.createElement('section');root.className='page-card bb20';root.innerHTML='<h3>Invoices & Payments</h3><p role="status" id="i21-msg"></p><button class="primary-btn" id="i21-new">New invoice</button><div id="i21-edit"></div><div id="i21-summary"></div><label>Search invoices <input id="i21-search" type="search"></label><label>Invoice month <input type="month" id="i21-month"></label><div id="i21-list"></div>';document.getElementById('workspace').prepend(root);
 const q=id=>root.querySelector('#i21-'+id),e=esc21,m=cash21,msg=t=>q('msg').textContent=t;let rows=[],clients=[],catalogue=[];
 const request=async(method,d)=>{const r=await window.busyBodyz[method](d);if(!r.success)throw Error(r.error||'Request failed');return r;};
 const financialRoot=document.createElement('section');
 financialRoot.className='page-card bb20';
 root.before(financialRoot);
 const refreshFinances=mountFinancialWorkspace(financialRoot,request,async invoices=>{
     q('search').value='';q('month').value='';
     await load();
     if(invoices.length===1) editor(invoices[0]);
     else root.scrollIntoView({block:'start'});
 });
 const paid=r=>r.payments.reduce((s,p)=>s+p.amount,0),balance=r=>r.status==='Voided'?0:r.total-paid(r),status=r=>r.status==='Voided'?'Voided':r.status==='Draft'?'Draft':paid(r)>=r.total?'Paid':r.due<today21()?'Overdue':paid(r)>0?'Partially paid':'Unpaid';
 async function load(){const r=await request('listInvoices');rows=r.invoices;clients=r.clients;try{catalogue=(await request("getServiceCatalogue")).services||[];}catch(err){catalogue=[];msg("Catalogue suggestions unavailable: "+err.message);}render();await refreshFinances();}
 function render(){const issued=rows.filter(r=>r.status==='Issued');q('summary').textContent=`Outstanding: ${m(issued.reduce((s,r)=>s+r.total-paid(r),0))} · Payments received this month: ${m(issued.flatMap(r=>r.payments).filter(p=>p.date.slice(0,7)===today21().slice(0,7)).reduce((s,p)=>s+p.amount,0))}`;const search=q('search').value.toLowerCase(),month=q('month').value;q('list').innerHTML=rows.filter(r=>(!month||r.date.startsWith(month))&&`${r.number} ${r.clientName} ${status(r)}`.toLowerCase().includes(search)).map(r=>`<article class="bb20-item"><strong>${e(r.number)} — ${e(r.clientName)}</strong><p>${e(status(r))} · ${e(r.date)} · Total ${m(r.total)} · Balance ${m(balance(r))}</p><button data-view="${e(r.id)}">View</button> ${r.status==='Draft'?`<button data-edit="${e(r.id)}">Edit</button>`:''} ${!r.billingKind&&r.status!=='Voided'?`<button data-copy="${e(r.id)}">Duplicate</button>`:''} ${r.status!=='Voided'?`<button data-void="${e(r.id)}">Void</button>`:''} <button data-pdf="${e(r.id)}">Export PDF</button> ${r.status==='Issued'&&paid(r)<r.total?`<button data-pay="${e(r.id)}">Record payment</button>`:''}</article>`).join('');}
 function show(){q('edit').scrollIntoView({block:'start'});const field=q('edit').querySelector('form input:not([type=hidden])');if(field)requestAnimationFrame(async()=>{if(!field.isConnected)return;try{await window.busyBodyz.restoreInvoiceFocus();}catch(err){console.warn('Invoice focus recovery:',err);}if(field.isConnected)field.focus({preventScroll:true});});}
 function editor(r={},copy=false){let items=(r.items||[]).map(i=>({...i,rate:i.rate/100}));if(!items.length)items=[{description:'',qty:1,rate:0}];q('edit').innerHTML=`<form class="bb20-item"><h3>${r.id&&!copy?'Edit draft':'New invoice'}</h3><div class="bb20-fields"><label>Client<select name="clientId" required><option value="">Choose client</option>${clients.map(c=>`<option value="${e(c.id)}">${e(c.name)}</option>`).join('')}</select></label><label>Invoice number<input name="number" required value="${e(copy?'':r.number)}"></label><label>Date<input name="date" type="date" required value="${e(copy?today21():r.date||today21())}"></label><label>Due date<input name="due" type="date" required value="${e(copy?today21():r.due||today21())}"></label></div><label>Import assigned service<select name="assignment"></select></label><button type="button" data-import>Import</button><div data-items></div><button type="button" data-add>Add item</button><div class="bb20-fields"><label>Discount CAD<input name="discount" type="number" min="0" step=".01" value="${(r.discount||0)/100}" required></label><label>Tax % (set as applicable)<input name="taxRate" type="number" min="0" max="100" step=".01" value="${r.taxRate||0}" required></label><label>Notes / payment instructions / tax registration<input name="notes" value="${e(r.notes)}"></label></div><p data-total></p><button name="action" value="draft">Save draft</button> <button name="action" value="issue">Issue invoice</button> <button type="button" data-cancel>Cancel</button></form>`;const f=q('edit').querySelector('form'),fields=f.elements;fields.clientId.value=r.clientId||'';fields.clientId.disabled=Boolean(r.billingKind);function assignments(){const c=clients.find(c=>String(c.id)===fields.clientId.value);fields.assignment.innerHTML='<option value="">Choose assignment</option>'+ (c?.assignments||[]).filter(a=>a.status==='Active').map(a=>`<option value="${e(a.id)}">${e(a.name)} — ${m(a.price*100)}</option>`).join('');}function suggestions(){const c=clients.find(c=>String(c.id)===fields.clientId.value),out=[],seen=new Set();const add=(description,rate,source,assignmentId)=>{const key=String(description||'').trim().toLowerCase();if(!key||seen.has(key))return;seen.add(key);out.push({description,rate,source,assignmentId});};(c?.assignments||[]).filter(a=>a.status==='Active').forEach(a=>add(a.name,a.price,'Assigned service',a.id));catalogue.filter(a=>a.active===true).forEach(a=>add(a.name,a.price,'Catalogue'));rows.filter(x=>String(x.clientId)===fields.clientId.value).slice().reverse().forEach(x=>x.items.forEach(i=>add(i.description,i.rate/100,'Previous invoice')));rows.slice().reverse().forEach(x=>x.items.forEach(i=>add(i.description,null,'Previous description')));return out;}
 function suggest(t){const panel=t.parentElement.querySelector('[data-suggestions]');if(!panel)return;const term=t.value.trim().toLowerCase();const matches=term?suggestions().filter(x=>x.description.toLowerCase().includes(term)).slice(0,8):[];panel.replaceChildren();panel.hidden=!matches.length;matches.forEach(x=>{const b=document.createElement('button');b.type='button';b.style.cssText='display:block;width:100%;text-align:left;margin:2px 0;white-space:normal';b.textContent=x.description+' — '+x.source+(x.rate==null?'':' · '+m(Math.round(x.rate*100)));b.onmousedown=ev=>ev.preventDefault();b.onclick=()=>{const i=items[Number(t.dataset.j)];i.description=x.description;if(x.rate!=null)i.rate=x.rate;else i.rate=0;if(x.assignmentId)i.assignmentId=x.assignmentId;else delete i.assignmentId;t.value=i.description;f.querySelector(`[data-j="${t.dataset.j}"][data-k="rate"]`).value=i.rate;panel.hidden=true;total();t.focus();};panel.append(b);});}
 if(r.billingKind){fields.assignment.closest('label').hidden=true;f.querySelector('[data-import]').hidden=true;}
 function total(){const sub=items.reduce((s,i)=>s+Math.round(Number(i.qty)*Math.round(Number(i.rate)*100)),0),net=sub-Math.round(Number(fields.discount.value)*100);f.querySelector('[data-total]').textContent=`Estimated total: ${m(net+Math.round(net*Number(fields.taxRate.value)/100))}`;}function draw(){f.querySelector('[data-items]').innerHTML=items.map((i,j)=>i.billingLineId?`<p>${e(i.description)} · ${Number(i.qty.toFixed(4))} × ${m(Math.round(i.rate*100))} · Linked billing line</p>`:`<div class="bb20-fields"><label>Description<input required data-j="${j}" data-k="description" value="${e(i.description)}" autocomplete="off"><span data-suggestions hidden style="max-height:220px;overflow:auto"></span></label><label>Quantity<input required type="number" min=".01" step="any" data-j="${j}" data-k="qty" value="${e(i.qty)}"></label><label>Rate CAD<input required type="number" min="0" step=".01" data-j="${j}" data-k="rate" value="${e(i.rate)}"></label><button type="button" data-remove="${j}">Remove</button></div>`).join('');total();}fields.clientId.onchange=()=>{items=items.filter(i=>!i.assignmentId);assignments();draw();};f.oninput=ev=>{const t=ev.target;if(t.dataset.k){const i=items[Number(t.dataset.j)];i[t.dataset.k]=t.value;if(t.dataset.k==='description'){delete i.assignmentId;suggest(t);}}total();};f.addEventListener('focusout',ev=>{const panel=ev.target.parentElement?.querySelector('[data-suggestions]');if(panel&&!panel.contains(ev.relatedTarget))panel.hidden=true;});f.addEventListener('keydown',ev=>{if(ev.target.dataset.k==='description'){const panel=ev.target.parentElement.querySelector('[data-suggestions]');if(ev.key==='Escape')panel.hidden=true;if(ev.key==='ArrowDown'&&!panel.hidden&&panel.firstElementChild){ev.preventDefault();panel.firstElementChild.focus();}}});f.onclick=ev=>{const t=ev.target;if(t.hasAttribute('data-add')){items.push({description:'',qty:1,rate:0});draw();}if(t.hasAttribute('data-remove')){items.splice(Number(t.dataset.remove),1);draw();}if(t.hasAttribute('data-import')){const a=clients.find(c=>String(c.id)===fields.clientId.value)?.assignments.find(a=>a.id===fields.assignment.value);if(a){const item={description:a.name,qty:1,rate:a.price,assignmentId:a.id};if(items.length===1&&!items[0].description.trim()&&Number(items[0].qty)===1&&Number(items[0].rate)===0)items[0]=item;else items.push(item);draw();}}if(t.hasAttribute('data-cancel'))q('edit').innerHTML='';};f.onsubmit=async ev=>{ev.preventDefault();const issue=ev.submitter?.value==='issue';if(issue&&!f.dataset.issueConfirmed){const panel=document.createElement('div');panel.setAttribute('role','group');panel.textContent='Issue invoice? Issued invoices cannot be edited. ';const yes=document.createElement('button'),no=document.createElement('button');yes.type=no.type='button';yes.textContent='Confirm issue';no.textContent='Cancel';panel.append(yes,no);f.querySelector('[data-issue-confirm]')?.remove();panel.dataset.issueConfirm='';f.append(panel);no.onclick=()=>panel.remove();yes.onclick=()=>{panel.remove();f.dataset.issueConfirmed='1';f.requestSubmit(ev.submitter);delete f.dataset.issueConfirmed;};yes.focus();return;}const data=Object.fromEntries(new FormData(f));const client=clients.find(c=>String(c.id)===(data.clientId??fields.clientId.value));try{f.querySelectorAll('button').forEach(b=>b.disabled=true);await request('saveInvoice',{...data,clientId:client?.id,id:copy?undefined:r.id,items,issue});q('edit').innerHTML='';await load();msg('Invoice saved.');}catch(err){msg(err.message);f.querySelectorAll('button').forEach(b=>b.disabled=false);}};assignments();draw();show();}
 function financialAction(invoice,payment){
     q('edit').innerHTML=`<form class="bb20-item">
         <h3>${payment?'Adjust payment':'Void invoice'} — ${e(invoice.number)}</h3>
         ${payment?`<p>Original amount ${m(payment.amount)} · ${e(payment.date)}</p>
             <label>Action <select name="mode"><option>Reversal</option><option>Correction</option></select></label>
             <div data-correction hidden>
                 <label>Corrected amount CAD <input name="amount" type="number" min=".01" step=".01" value="${payment.amount/100}"></label>
                 <label>Method <input name="method" value="${e(payment.method)}"></label>
                 <label>Reference <input name="reference" value="${e(payment.reference)}"></label>
             </div>
             <label>Adjustment date <input type="date" name="date" min="${e(payment.date)}" value="${today21()}" required></label>`:
             '<p>The invoice stays in history. Eligible sessions will become available for rebilling.</p>'}
         <label>Reason <input name="reason" maxlength="500" required></label>
         <p role="status" data-error></p>
         <button type="submit">Confirm ${payment?'adjustment':'void'}</button>
         <button type="button" data-cancel>Cancel</button>
     </form>`;
     const form=q('edit').querySelector('form');
     if(payment) form.elements.mode.onchange=()=>{
         const correction=form.elements.mode.value==='Correction';
         form.querySelector('[data-correction]').hidden=!correction;
         form.elements.amount.required=correction;
     };
     form.querySelector('[data-cancel]').onclick=()=>q('edit').replaceChildren();
     form.onsubmit=async event=>{
         event.preventDefault();
         const button=event.submitter;
         button.disabled=true;
         try{
             await request(payment?'adjustInvoicePayment':'voidInvoice',{
                 ...Object.fromEntries(new FormData(form)),id:invoice.id,paymentId:payment?.id
             });
             q('edit').replaceChildren();
             await load();
             msg(payment?'Payment adjustment recorded.':'Invoice voided.');
         }catch(error){form.querySelector("[data-error]").textContent=error.message;button.disabled=false;}
     };
     show();
 }
 q('new').onclick=()=>editor();q('search').oninput=q('month').oninput=render;q('list').onclick=async ev=>{const t=ev.target,d=t.dataset,r=rows.find(r=>r.id===(d.view||d.edit||d.copy||d.pdf||d.pay||d.void));if(!r)return;try{if(d.void) financialAction(r);if(d.edit)editor(r);if(d.copy)editor(r,true);if(d.pdf){t.disabled=true;const result=await request('exportInvoice',r.id);if(!result.canceled)msg('PDF saved: '+result.filePath);}if(d.view){q('edit').innerHTML=`<article class="bb20-item"><h3>${e(status(r))} invoice ${e(r.number)}</h3><p>${e(r.clientName)} · ${e(r.date)} · Due ${e(r.due)}</p>${r.items.map(i=>`<p>${e(i.description)} — ${Number(i.qty.toFixed(4))} × ${m(i.rate)} = ${m(i.amount)}</p>`).join('')}<p>Subtotal ${m(r.subtotal)} · Discount ${m(r.discount)} · Tax ${m(r.tax)} · Total ${m(r.total)}</p><p>${e(r.notes)}</p><h4>Payments</h4>${r.payments.map(p=>`<p>${e(p.date)} · ${m(p.amount)} · ${e(p.method)} · ${e(p.reference)} ${p.reverses?'· Reversal':p.corrects?'· Corrected payment':''}
 ${r.status==='Issued'&&p.amount>0&&!r.payments.some(i=>i.reverses===p.id)?`<button data-adjust="${e(p.id)}">Correct or reverse</button>`:''}</p>`).join('')}<p>Balance ${m(balance(r))}</p><button data-close>Close</button></article>`;q('edit').querySelector('[data-close]').onclick=()=>q('edit').innerHTML='';
 q('edit').querySelectorAll('[data-adjust]').forEach(button=>button.onclick=()=>financialAction(r,r.payments.find(p=>p.id===button.dataset.adjust)));
 show();}if(d.pay){q('edit').innerHTML=`<form class="bb20-item"><h3>Record payment — ${e(r.number)}</h3><label>Amount CAD<input name="amount" type="number" min=".01" max="${(r.total-paid(r))/100}" step=".01" required></label><label>Date<input name="date" type="date" value="${today21()}" required></label><label>Method<input name="method"></label><label>Reference<input name="reference"></label><button>Save payment</button> <button type="button" data-cancel>Cancel</button></form>`;const f=q('edit').querySelector('form'),requestId=crypto.randomUUID();f.querySelector('[data-cancel]').onclick=()=>q('edit').innerHTML='';f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button');b.disabled=true;try{await request('recordInvoicePayment',{...Object.fromEntries(new FormData(f)),id:r.id,requestId});q('edit').innerHTML='';await load();msg('Payment recorded.');}catch(err){msg(err.message);b.disabled=false;}};show();}}catch(err){msg(err.message);}finally{t.disabled=false;}};try{await load();}catch(err){msg(err.message);q('new').disabled=true;}
}
