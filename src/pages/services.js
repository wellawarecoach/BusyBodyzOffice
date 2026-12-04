const categories=["Private studio","Semi-private","In-home","Online","Group","Reset","Other"];
const units=["Monthly","Session","Hourly","Package"];
const money=n=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD"}).format(n);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const options=(items)=>items.map(v=>`<option>${esc(v)}</option>`).join("");
export function servicesPage(){return `<section class="bb20 page-card"><h3>Service catalogue</h3><p>Prices in CAD, before applicable taxes. Packages and agreed client rates are managed separately.</p><button class="primary-btn" id="bb20-add">+ Add Service</button><p id="bb20-message" role="status"></p><div id="bb20-editor"></div><div class="bb20-fields"><label>Search<input id="bb20-search" type="search"></label><label>Category<select id="bb20-category"><option>All</option>${options(categories)}</select></label><label>Status<select id="bb20-status"><option>Active</option><option>Archived</option><option>All</option></select></label></div><div id="bb20-list"></div></section>`;}
// Batch 20F — Bring editors into view and restore the originating control.
function revealEditor(form, field){
 const target=form.elements.namedItem(field);
 form.scrollIntoView({block:"start",behavior:"instant"});
 target?.focus({preventScroll:true});
}
function returnToService(q,id){
 const target=Array.from(q("list").querySelectorAll("[data-edit]")).find(b=>b.dataset.edit===String(id))||q("add");
 target.scrollIntoView({block:"center",behavior:"instant"});
 target.focus({preventScroll:true});
}
// Batch 22 — non-blocking, row-local confirmation.
function bindDeletion(q,rows,remove,render,message){
 q("list").querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{
  const r=rows.find(x=>x.id===b.dataset.delete);if(!r)return;
  q("list").querySelectorAll("[data-delete-panel]").forEach(p=>p.remove());
  const panel=document.createElement("div");panel.dataset.deletePanel="";panel.className="bb20-item";
  panel.innerHTML=`<p role="alert">Permanently delete <strong>${esc(r.name)}</strong>? This cannot be undone.</p><button type="button" class="secondary-btn" data-cancel-delete>Cancel</button> <button type="button" class="primary-btn" data-confirm-delete>Delete permanently</button><p role="status" data-delete-error></p>`;
  b.after(panel);const cancel=panel.querySelector("[data-cancel-delete]"),confirm=panel.querySelector("[data-confirm-delete]");
  cancel.onclick=()=>{panel.remove();b.focus();};cancel.focus();
  confirm.onclick=async()=>{confirm.disabled=cancel.disabled=true;try{await remove(r.id);q("editor").replaceChildren();render();message("Deleted successfully.");returnToService(q);}catch(e){panel.querySelector("[data-delete-error]").textContent=e.message;confirm.disabled=cancel.disabled=false;cancel.focus();}};
 });
}
async function request(method,data){const r=await window.busyBodyz[method](data);if(!r.success)throw new Error(r.error||"Request failed");return r;}
export async function initializeServices(){
 const root=document.querySelector(".bb20"); if(!root)return;
 const q=id=>root.querySelector("#bb20-"+id); const message=t=>q("message").textContent=t; let rows=[];
 function render(){const search=q("search").value.toLowerCase(),category=q("category").value,status=q("status").value;
 const filtered=rows.filter(r=>r.name.toLowerCase().includes(search)&&(category==="All"||r.category===category)&&(status==="All"||r.active===(status==="Active")));
 q("list").innerHTML=`<p>${filtered.length} of ${rows.length} services</p>`+filtered.map(r=>`<article class="bb20-item"><strong>${esc(r.name)}</strong><p>${esc(r.category)} · ${money(r.price)} / ${esc(r.unit)}${r.sessions?` · ${r.sessions} sessions`:""} · ${r.active?"Active":"Archived"}</p><p>${esc(r.notes)}</p><button class="secondary-btn" data-edit="${esc(r.id)}">Edit</button> <button class="secondary-btn" data-toggle="${esc(r.id)}">${r.active?"Archive":"Restore"}</button> <button class="secondary-btn" data-delete="${esc(r.id)}">Delete</button></article>`).join("");
 q("list").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editor(rows.find(r=>r.id===b.dataset.edit)));
 bindDeletion(q,rows,async id=>{rows=(await request("deleteService",{id})).services;},render,message);
 q("list").querySelectorAll("[data-toggle]").forEach(b=>b.onclick=async()=>{const r=rows.find(r=>r.id===b.dataset.toggle);b.disabled=true;try{rows=(await request("saveService",{...r,active:!r.active})).services;render();message("Service updated.");}catch(e){message(e.message);b.disabled=false;}});
 }
 function editor(r={active:true}){q("editor").innerHTML=`<form class="bb20-item"><h3>${r.id?"Edit":"Add"} service</h3><div class="bb20-fields"><label>Name<input name="name" required maxlength="160" value="${esc(r.name)}"></label><label>Category<select name="category">${options(categories)}</select></label><label>Billing unit<select name="unit">${options(units)}</select></label><label>Price (CAD)<input name="price" type="number" min="0" max="1000000" step="0.01" required value="${esc(r.price)}"></label><label>Included sessions (optional)<input name="sessions" type="number" min="1" step="1" value="${esc(r.sessions)}"></label><label>Notes<input name="notes" maxlength="2000" value="${esc(r.notes)}"></label></div><button class="primary-btn">Save</button> <button type="button" class="secondary-btn" data-cancel>Cancel</button></form>`;
 const f=q("editor").querySelector("form");f.category.value=r.category||categories[0];f.unit.value=r.unit||units[0];f.querySelector("[data-cancel]").onclick=()=>{q("editor").replaceChildren();returnToService(q,r?.id);};f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector("button");b.disabled=true;try{rows=(await request("saveService",{...r,...Object.fromEntries(new FormData(f))})).services;q("editor").replaceChildren();render();message("Service saved.");returnToService(q,r.id);}catch(e){message(e.message);b.disabled=false;}};
 revealEditor(f,"name");
 }
 q("add").onclick=()=>editor();["search","category","status"].forEach(id=>q(id).oninput=render);
 try{rows=(await request("getServiceCatalogue")).services;render();}catch(e){message(e.message);q("add").disabled=true;}
}
export async function openClientServices(client,back){
 document.getElementById("workspace").innerHTML=`<section class="bb20 page-card"><button class="secondary-btn" id="bb20-back">← Back to Profile</button><h3>Services & Packages — ${esc(client.firstName)} ${esc(client.lastName)}</h3><p>Agreed rates are independent of later catalogue changes.</p><p role="status" id="bb20-message"></p><button class="primary-btn" id="bb20-add">+ Assign Service</button><div id="bb20-editor"></div><div id="bb20-list"></div></section>`;
 const root=document.querySelector(".bb20"),q=id=>root.querySelector("#bb20-"+id),message=t=>q("message").textContent=t;let rows=[],services=[],history=[],packages=[],serviceCounts=[],serviceInvoices=[];q("back").onclick=back;q("add").disabled=true;
 function packageSummary(id) {
     const cycles = packages.find(row => row.id === id)?.cycles || [];
     return cycles.map(cycle => `${esc(cycle.label)} · ${cycle.used} used · ${
         cycle.eligible ? (cycle.capacity - cycle.used) + ' remaining' : esc(cycle.status) + ' · unavailable'}`).join('<br>') ||
         'No package purchases recorded.';
 }
 function sessionSummary(assignment) {
     const counts = serviceCounts.find(row => row.id === assignment.id);
     if (!counts) return '';
     const pending = counts.pending
         ? `<p>Completed appointments awaiting attendance: ${counts.pending}. Save attendance in Calendar.</p>`
         : '';
     return `<p>Sessions attended: ${counts.attendedThisMonth} this month · ${counts.attended} total</p>
         <p>Chargeable sessions: ${counts.chargeableThisMonth} this month · ${counts.chargeable} total</p>${pending}`;
 }
 function paymentHistory(assignment) {
     const linked = serviceInvoices.filter(invoice => invoice.assignmentIds.includes(assignment.id));
     if (!linked.length) return '';
     return `<details><summary>Invoice payments · Latest: ${esc(linked[0].status)} (${linked.length})</summary>${linked.map(invoice => {
         const withoutPackage = assignment.unit === 'Package' && invoice.status === 'Paid in full' &&
             invoice.packageAssignmentId !== assignment.id;
         return `<p>Invoice ${esc(invoice.number)} · ${esc(invoice.billingPeriod || invoice.date)} ·
             ${esc(invoice.status)}${withoutPackage ? ' · No package sessions added by this invoice' : ''}</p>`;
     }).join('')}</details>`;
 }
 function packagePaymentForm(assignment) {
     const candidates = packages.find(row => row.id === assignment.id)?.paidInvoiceCandidates || [];
     if (!candidates.length) return '';
     return `<details><summary>Apply existing paid invoice to this package</summary>
         <form data-package-payment="${esc(assignment.id)}">
             <p>Confirm the invoice covers this package of ${assignment.sessions} sessions.</p>
             <label>Paid invoice <select name="invoiceId" required><option value="">Choose an invoice</option>${
                 candidates.map(invoice => `<option value="${esc(invoice.id)}">#${esc(invoice.number)} · ${esc(invoice.date)} ·
                     ${money(invoice.total / 100)} · ${esc(invoice.description)}</option>`).join('')}</select></label>
             <label>Package start <input type="date" name="startDate" value="${esc(assignment.startDate)}"
                 min="${esc(assignment.startDate)}" required></label>
             <button type="submit">Apply payment to package</button>
             <p role="status" data-package-error></p>
         </form></details>`;
 }
 async function linkPackagePayment(event) {
     event.preventDefault();
     const form = event.currentTarget;
     const button = form.querySelector('button');
     button.disabled = true;
     try {
         await request('linkPackagePayment', { ...Object.fromEntries(new FormData(form)),
             clientId: client.id, assignmentId: form.dataset.packagePayment });
         await openClientServices(client, back);
         const status = document.getElementById('bb20-message');
         if (status) status.textContent = 'Existing payment applied to the package.';
     } catch (error) {
         form.querySelector('[data-package-error]').textContent = error.message;
         button.disabled = false;
     }
 }
 function render(){q("list").innerHTML=rows.length?rows.map(r=>`<article class="bb20-item"><strong>${esc(r.name)}</strong><p>${money(r.price)} / ${esc(r.unit)} · ${esc(r.status)} · Start ${esc(r.startDate)}${r.sessions?` · ${r.sessions} sessions`:""}</p><p>${esc(r.notes)}</p>${sessionSummary(r)}${paymentHistory(r)}${r.unit === 'Package' ? `<p>${packageSummary(r.id)}</p>${packagePaymentForm(r)}` : ''}<button class="secondary-btn" data-edit="${esc(r.id)}">Edit assignment</button> <button class="secondary-btn" data-delete="${esc(r.id)}">Delete assignment</button></article>`).join(""):"<p>No assigned services yet.</p>";q("list").querySelectorAll("[data-package-payment]").forEach(form=>form.onsubmit=linkPackagePayment);q("list").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editor(rows.find(r=>r.id===b.dataset.edit)));bindDeletion(q,rows,async id=>{rows=(await request("deleteClientService",{id,clientId:client.id})).assignments;},render,message);}
 function editor(r){const active=services.filter(s=>s.active);if(!r&&!active.length){message("Create an active service first.");return;}
 q("editor").innerHTML=`<form class="bb20-item"><div class="bb20-fields">${r?`<p>${esc(r.name)}</p>`:`<label>Service<select name="serviceId">${active.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} — ${money(s.price)} / ${esc(s.unit)}</option>`).join("")}</select></label>`}<label>Agreed price (CAD)<input name="price" type="number" min="0" max="1000000" step="0.01" required value="${esc(r?.price??active[0]?.price)}"></label><label>Start date<input name="startDate" type="date" required value="${esc(r?.startDate||new Date().toLocaleDateString("en-CA"))}"></label><label>Status<select name="status"><option>Active</option><option>Ended</option></select></label><label>Notes<input name="notes" maxlength="2000" value="${esc(r?.notes)}"></label></div><button class="primary-btn">Save assignment</button> <button type="button" class="secondary-btn" data-cancel>Cancel</button></form>`;
 const f=q("editor").querySelector("form");f.status.value=r?.status||"Active";if(!r)f.serviceId.onchange=()=>{f.price.value=active.find(s=>s.id===f.serviceId.value).price;};f.querySelector("[data-cancel]").onclick=()=>{q("editor").replaceChildren();returnToService(q,r?.id);};f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector("button");b.disabled=true;try{rows=(await request("saveClientService",{id:r?.id,clientId:client.id,...Object.fromEntries(new FormData(f))})).assignments;({history,packages,serviceCounts,serviceInvoices}=await request("getSessionHistory",client.id));q("editor").replaceChildren();render();message("Assignment saved.");returnToService(q,r?.id);}catch(e){message(e.message);b.disabled=false;}};
 revealEditor(f,r?"price":"serviceId");
 }
 q("add").onclick=()=>editor();try{const result=await request("getClientServices",client.id);rows=result.assignments;services=result.services;({history,packages,serviceCounts,serviceInvoices}=await request("getSessionHistory",client.id));render();
 const unlinkedPaid = serviceInvoices.filter(invoice => invoice.status === 'Paid in full' && !invoice.assignmentIds.length);
 if (unlinkedPaid.length) {
     const notice = document.createElement('p');
     notice.textContent = 'Paid invoices without an assigned service: ' + unlinkedPaid.map(invoice => invoice.number).join(', ');
     root.append(notice);
 }
 const panel=document.createElement("section");panel.className="bb20-item";panel.innerHTML=`<h3>Session history</h3>${history.map(h=>`<p>${esc(h.date)} · ${esc(h.title)} · ${esc(h.serviceName||"Unlinked service")} · ${esc(h.outcome)} · ${h.chargeable?"Chargeable":"Not chargeable"} · ${h.used} package session used</p>`).join("")||"<p>No attendance recorded.</p>"}`;root.append(panel);q("add").disabled=false;}catch(e){message(e.message);}
}
