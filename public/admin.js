const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let adminPassword = sessionStorage.getItem("animezone-owner-session") || "";
function showOwner(){ $("#loginPanel").hidden=true; $("#ownerPanel").hidden=false; loadCatalog(); }
async function verify(password){
 const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
 if(!r.ok) throw new Error("Incorrect password. Try again.");
 adminPassword=password;sessionStorage.setItem("animezone-owner-session",password);showOwner();
}
if(adminPassword){verify(adminPassword).catch(()=>{sessionStorage.removeItem("animezone-owner-session");adminPassword="";});}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginMessage").textContent="Checking…";try{await verify($("#adminPassword").value);$("#loginMessage").textContent="";}catch(err){$("#loginMessage").textContent=err.message;}});
$("#logoutBtn").onclick=()=>{sessionStorage.removeItem("animezone-owner-session");adminPassword="";$("#ownerPanel").hidden=true;$("#loginPanel").hidden=false;$("#adminPassword").value="";};
async function loadCatalog(){const box=$("#adminCatalog");box.innerHTML='<p class="muted">Loading…</p>';try{const r=await fetch("/api/catalog");const items=await r.json();box.innerHTML=items.length?items.map(x=>`<article class="video-card"><h3>${esc(x.title)}</h3><div class="muted small">Episode ${esc(x.episode)}</div><button class="btn ghost" data-delete="${esc(x.id)}">Delete</button></article>`).join(""):'<p class="muted">No episodes yet.</p>';}catch{box.innerHTML='<p class="muted">Could not load catalog.</p>';}}
$("#adminForm").addEventListener("submit",async e=>{e.preventDefault();$("#adminMessage").textContent="Adding episode…";const body={title:$("#videoTitle").value,episode:$("#videoEpisode").value,videoUrl:$("#videoUrl").value,poster:$("#videoPoster").value,animeId:$("#animeId").value};try{const r=await fetch("/api/catalog",{method:"POST",headers:{"Content-Type":"application/json","x-admin-password":adminPassword},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not add episode.");$("#adminMessage").textContent="Episode added.";e.target.reset();$("#videoEpisode").value="1";loadCatalog();}catch(err){$("#adminMessage").textContent=err.message;}});
$("#adminCatalog").addEventListener("click",async e=>{const b=e.target.closest("[data-delete]");if(!b)return;if(!confirm("Delete this episode?"))return;const r=await fetch(`/api/catalog/${b.dataset.delete}`,{method:"DELETE",headers:{"x-admin-password":adminPassword}});$("#adminMessage").textContent=r.ok?"Episode deleted.":"Could not delete episode. Sign in again.";loadCatalog();});
