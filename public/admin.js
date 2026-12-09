const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let adminPassword = sessionStorage.getItem("animezone-owner-session") || "";
let previewHls = null;
function showOwner(){ $("#loginPanel").hidden=true; $("#ownerPanel").hidden=false; loadCatalog(); }
async function verify(password){
 const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
 if(!r.ok) throw new Error("Incorrect password. Try again.");
 adminPassword=password;sessionStorage.setItem("animezone-owner-session",password);showOwner();
}
if(adminPassword){verify(adminPassword).catch(()=>{sessionStorage.removeItem("animezone-owner-session");adminPassword="";});}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginMessage").textContent="Checking…";try{await verify($("#adminPassword").value);$("#loginMessage").textContent="";}catch(err){$("#loginMessage").textContent=err.message;}});
$("#logoutBtn").onclick=()=>{sessionStorage.removeItem("animezone-owner-session");adminPassword="";$("#ownerPanel").hidden=true;$("#loginPanel").hidden=false;$("#adminPassword").value="";stopPreview();};
function stopPreview(){const video=$("#previewVideo");if(previewHls){previewHls.destroy();previewHls=null;}video.pause();video.removeAttribute("src");video.load();}
function testVideo(){
 const url=$("#videoUrl").value.trim();
 if(!/^https?:\/\//i.test(url)){ $("#adminMessage").textContent="Enter a valid http(s) video URL first."; return; }
 const panel=$("#previewPanel"),video=$("#previewVideo"),message=$("#previewMessage");
 panel.hidden=false;message.textContent="Trying to load the video…";
 if(previewHls){previewHls.destroy();previewHls=null;}
 video.pause();video.removeAttribute("src");video.load();
 const isHls=/\.m3u8(?:$|[?#])/i.test(url);
 if(isHls && window.Hls && Hls.isSupported()){
   previewHls=new Hls();previewHls.loadSource(url);previewHls.attachMedia(video);
   previewHls.on(Hls.Events.MANIFEST_PARSED,()=>{message.textContent="Stream loaded. Press Play to confirm playback.";});
   previewHls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)message.textContent="Could not load this HLS stream. It may be expired or restricted by its provider.";});
 }else{
   video.src=url;
   video.addEventListener("loadedmetadata",()=>{message.textContent="Video loaded. Press Play to confirm playback."},{once:true});
 }
 video.onerror=()=>{message.textContent="The browser could not play this link. It may be expired, blocked, or not a direct supported video stream.";};
 panel.scrollIntoView({behavior:"smooth",block:"nearest"});
}
$("#testVideoBtn").addEventListener("click",testVideo);
async function loadCatalog(){const box=$("#adminCatalog");box.innerHTML='<p class="muted">Loading…</p>';try{const r=await fetch("/api/catalog");const items=await r.json();box.innerHTML=items.length?items.map(x=>`<article class="video-card"><h3>${esc(x.title)}</h3><div class="muted small">Episode ${esc(x.episode)}</div><button class="btn ghost" data-delete="${esc(x.id)}">Delete</button></article>`).join(""):'<p class="muted">No episodes yet.</p>';}catch{box.innerHTML='<p class="muted">Could not load catalog.</p>';}}
$("#adminForm").addEventListener("submit",async e=>{e.preventDefault();$("#adminMessage").textContent="Saving episode…";const body={title:$("#videoTitle").value,episode:$("#videoEpisode").value,videoUrl:$("#videoUrl").value,poster:$("#videoPoster").value,animeId:$("#animeId").value};try{const r=await fetch("/api/catalog",{method:"POST",headers:{"Content-Type":"application/json","x-admin-password":adminPassword},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not add episode.");$("#adminMessage").textContent="Episode saved. If the URL is temporary, it may stop working when it expires.";e.target.reset();$("#videoEpisode").value="1";stopPreview();$("#previewPanel").hidden=true;loadCatalog();}catch(err){$("#adminMessage").textContent=err.message;}});
$("#adminCatalog").addEventListener("click",async e=>{const b=e.target.closest("[data-delete]");if(!b)return;if(!confirm("Delete this episode?"))return;const r=await fetch(`/api/catalog/${b.dataset.delete}`,{method:"DELETE",headers:{"x-admin-password":adminPassword}});$("#adminMessage").textContent=r.ok?"Episode deleted.":"Could not delete episode. Sign in again.";loadCatalog();});
