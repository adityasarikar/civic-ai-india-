/* assets/app.js — shared shell: theme, top bar, session, notifications, helpers. */
"use strict";

/* theme (dark/light) — persisted */
(function(){
  var t; try{ t=localStorage.getItem("civicai_theme"); }catch(e){}
  document.documentElement.setAttribute("data-theme", t==="light"?"light":"dark");
})();
function toggleTheme(){
  var h=document.documentElement;
  var next=h.getAttribute("data-theme")==="dark"?"light":"dark";
  h.setAttribute("data-theme",next);
  try{ localStorage.setItem("civicai_theme",next); }catch(e){}
  var b=document.getElementById("themeBtn"); if(b) b.textContent=next==="dark"?"🌙":"☀️";
}

/* tiny helpers */
function $(id){ return document.getElementById(id); }
function esc(s){ var d=document.createElement("div"); d.textContent=s==null?"":String(s); return d.innerHTML; }
/* api() is provided by static-api.js (GitHub Pages build) */
var toastTimer;
function toast(ic,t,s){
  var el=$("toast"); if(!el){ el=document.createElement("div"); el.id="toast"; el.innerHTML='<span class="ti"></span><div><div class="tt"></div><div class="ts"></div></div>'; document.body.appendChild(el); }
  el.querySelector(".ti").textContent=ic; el.querySelector(".tt").textContent=t; el.querySelector(".ts").textContent=s||"";
  el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.classList.remove("show");},3600);
}
function statusCls(stages,s){ return "st"+Math.max(0,stages.indexOf(s)); }
function fmtDate(iso){ try{ return new Date(iso+(iso&&iso.indexOf("Z")<0?"Z":"")).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}); }catch(e){ return iso; } }

/* top bar — injected on every page; CURRENT set via data-page on <body> */
var NAV=[["dashboard","Dashboard"],["report","Report Waste"],["detect","AI Detection"],["history","My Complaints"],["track","Track"],["guide","Waste Guide"],["civic","Civic Sense"],["centers","Recycling Centers"],["about","About"]];
function buildShell(){
  var page=document.body.getAttribute("data-page")||"";
  var bar=document.createElement("div"); bar.className="topbar";
  bar.innerHTML='<div class="wrap topbar-in">'
   +'<a class="logo" href="dashboard.html" aria-label="CivicAI"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="none" stroke="var(--saffron)" stroke-width="5"/><circle cx="50" cy="50" r="7" fill="var(--saffron)"/><g stroke="var(--saffron)" stroke-width="3"><line x1="50" y1="8" x2="50" y2="92"/><line x1="8" y1="50" x2="92" y2="50"/><line x1="21" y1="21" x2="79" y2="79"/><line x1="79" y1="21" x2="21" y2="79"/></g></svg>Civic<b>AI</b></a>'
   +'<nav class="nav" id="nav">'+NAV.map(function(n){return '<a href="'+n[0]+'.html"'+(n[0]===page?' class="on"':'')+'>'+n[1]+'</a>';}).join("")+'<a href="municipal.html" id="navAdmin" style="display:none">🏛️ Municipal</a></nav>'
   +'<div class="top-actions">'
   +'<button class="iconbtn" id="themeBtn" title="Toggle dark / light" onclick="toggleTheme()">🌙</button>'
   +'<button class="iconbtn" id="notifBtn" title="Notifications" onclick="toggleNotifs()">🔔<span class="dot" id="notifDot"></span></button>'
   +'<a class="userchip" href="profile.html" id="userChip"><span class="av">👤</span><span id="userName">…</span></a>'
   +'<button class="iconbtn ham" onclick="document.getElementById(\'nav\').classList.toggle(\'open\')" aria-label="Menu">☰</button>'
   +'</div></div>';
  document.body.prepend(bar);
  var t=document.documentElement.getAttribute("data-theme");
  $("themeBtn").textContent=t==="dark"?"🌙":"☀️";

  var panel=document.createElement("div"); panel.className="notif-panel glass card"; panel.id="notifPanel"; document.body.appendChild(panel);

  var foot=document.createElement("footer"); foot.className="app-foot";
  foot.innerHTML='<div class="wrap"><span>Civic<b style="color:var(--saffron)">AI</b> · Smart Waste Management Platform</span><span>Swachh Bharat · SWM Rules 2016 · Built for India 🇮🇳</span></div><div class="tricolor" style="margin-top:22px"></div>';
  document.body.appendChild(foot);

  // session identity
  api("/profile").then(function(u){
    $("userName").textContent=(u.name||u.email||"Citizen").split(" ")[0];
    if(u.picture && /^https:\/\//.test(u.picture)){
      var img=document.createElement("img"); img.src=u.picture; img.alt=""; img.referrerPolicy="no-referrer";
      var chip=$("userChip"); chip.querySelector(".av").replaceWith(img);
    }
    if(u.role==="admin") $("navAdmin").style.display="";
    window.__me=u;
    document.dispatchEvent(new CustomEvent("me-ready",{detail:u}));
  }).catch(function(){});
  refreshNotifs();
  setInterval(refreshNotifs, 30000);
}
var notifsCache=[];
function refreshNotifs(){
  api("/notifications").then(function(list){
    notifsCache=list;
    var unread=list.filter(function(n){return !n.read;}).length;
    var dot=$("notifDot"); if(dot) dot.style.display=unread?"block":"none";
  }).catch(function(){});
}
function toggleNotifs(){
  var p=$("notifPanel");
  if(p.classList.contains("open")){ p.classList.remove("open"); return; }
  p.innerHTML = notifsCache.length
    ? notifsCache.map(function(n){ return '<div class="notif'+(n.read?'':' unread')+'"><div class="t">'+esc(n.title)+'</div><div class="m">'+esc(n.body)+'</div><div class="d">'+esc(fmtDate(n.created_at))+'</div></div>'; }).join("")
    : '<div class="notif" style="color:var(--muted)">No notifications yet — file a complaint to get updates here.</div>';
  p.classList.add("open");
  api("/notifications/read",{method:"POST"}).then(refreshNotifs).catch(function(){});
  document.addEventListener("click",function close(e){ if(!p.contains(e.target) && e.target.id!=="notifBtn"){ p.classList.remove("open"); document.removeEventListener("click",close);} });
}

/* reveal */
function initReveal(){
  var els=document.querySelectorAll(".rv");
  if(typeof IntersectionObserver==="undefined"){ els.forEach(function(e){e.classList.add("in");}); return; }
  var obs=new IntersectionObserver(function(en){ en.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("in"); obs.unobserve(e.target);} }); },{threshold:.1});
  els.forEach(function(e){ obs.observe(e); });
}
document.addEventListener("DOMContentLoaded",function(){
  if(typeof requireDemoAuth==="function") requireDemoAuth();
  buildShell(); initReveal();
});
