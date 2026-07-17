/* assets/static-api.js — GitHub Pages build.
   Implements the SAME api() endpoints the pages already call, entirely in the
   browser over localStorage. No server needed. Data stays on this device. */
"use strict";
(function(){
  var KEY="civicai_static_v1";
  var STAGES=["Submitted","Under Review","Assigned to Ward","Officer Assigned","Cleaning Started","Cleaning Completed","Citizen Feedback","Closed"];
  var PRIORITIES=["Low","Medium","High","Critical"];
  var WARDS=["Ward 1 — North","Ward 2 — South","Ward 3 — East","Ward 4 — West","Ward 5 — Central","Ward 6 — MIDC"];
  var OFFICERS=["R. Deshmukh","S. Kulkarni","A. Pawar","M. Shaikh","V. Jadhav","P. Birajdar"];
  var NOTES={"Under Review":"🔍 Your complaint is under review by the municipal cell.","Assigned to Ward":"🗂️ Routed to your ward office.","Officer Assigned":"👷 A sanitation officer has been assigned.","Cleaning Started":"🚛 The cleanup crew has started work at the site.","Cleaning Completed":"✅ Cleaning completed. Please rate the work (Citizen Feedback).","Citizen Feedback":"⭐ Thanks for your feedback!","Closed":"🎉 Complaint closed. +15 Green Points for a verified resolution."};

  function now(){ return new Date().toISOString().slice(0,19).replace("T"," "); }
  function load(){
    var s=null; try{ s=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){}
    if(!s){ s=seed(); save(s); }
    return s;
  }
  function save(s){ try{ localStorage.setItem(KEY,JSON.stringify(s)); }catch(e){} }
  function daysAgo(n){ var d=new Date(Date.now()-n*864e5); return d.toISOString().slice(0,19).replace("T"," "); }

  function seed(){
    return {
      user:null,
      points:0, nid:1, cn:2100,
      notifications:[],
      complaints:[
        {id:"WCS-2086",type:"mixed",description:"Garbage pile growing near the market entrance.",priority:"High",status:"Closed",ward:WARDS[4],officer:OFFICERS[1],lat:17.6688,lng:75.9060,area:"Siddheshwar Peth",city:"Solapur",state:"Maharashtra",postcode:"413001",created_at:daysAgo(9),updated_at:daysAgo(6),feedback_rating:5,photo:null,demo:true},
        {id:"WCS-2093",type:"plastic_bottle",description:"Bottles dumped beside the bus stop bench.",priority:"Medium",status:"Cleaning Completed",ward:WARDS[2],officer:OFFICERS[3],lat:17.6492,lng:75.9214,area:"Hotgi Road",city:"Solapur",state:"Maharashtra",postcode:"413003",created_at:daysAgo(4),updated_at:daysAgo(1),photo:null,demo:true},
        {id:"WCS-2100",type:"ewaste",description:"Old TVs and wires left on the footpath.",priority:"Medium",status:"Officer Assigned",ward:WARDS[0],officer:OFFICERS[0],lat:17.6755,lng:75.8935,area:"Vijapur Naka",city:"Solapur",state:"Maharashtra",postcode:"413004",created_at:daysAgo(2),updated_at:daysAgo(1),photo:null,demo:true}
      ]
    };
  }

  function wardFor(lat,lng){
    if(typeof lat!=="number"||typeof lng!=="number") return WARDS[4];
    var h=Math.abs(Math.floor(lat*1e4)+Math.floor(lng*1e4));
    return WARDS[h%WARDS.length];
  }
  function levelFor(p){ return p>=500?5:p>=250?4:p>=100?3:p>=50?2:1; }
  var BADGES=[{at:10,name:"First Reporter",icon:"🌱"},{at:50,name:"Ward Watcher",icon:"👁️"},{at:100,name:"Eco Warrior",icon:"♻️"},{at:250,name:"Green Champion",icon:"🏆"},{at:500,name:"City Guardian",icon:"🛡️"}];

  function notify(s,cid,title,body){ s.notifications.unshift({id:s.nid++,complaint_id:cid,title:title,body:body,read:0,created_at:now()}); }
  function addPoints(s,n){ s.points+=n; return s.points; }
  function mine(s){ return s.complaints.filter(function(c){return !c.demo;}); }
  function find(s,id){ id=(id||"").toUpperCase(); for(var i=0;i<s.complaints.length;i++) if(s.complaints[i].id===id) return s.complaints[i]; return null; }

  function profile(s){
    var m=mine(s);
    var resolved=m.filter(function(c){return c.status==="Closed"||c.status==="Citizen Feedback";}).length;
    var u=s.user||{name:"Demo Citizen",email:"demo@civicai.in",provider:"demo",picture:null};
    return {id:1,email:u.email,name:u.name,picture:u.picture||null,provider:u.provider,role:"admin",
      points:s.points,level:levelFor(s.points),badges:BADGES.filter(function(b){return s.points>=b.at;}),
      total:m.length,resolved:resolved,open:m.filter(function(c){return c.status!=="Closed";}).length};
  }
  function analytics(s){
    var rows=s.complaints,byStatus={},byType={},byWard={},byDay={},rMs=0,rN=0;
    rows.forEach(function(c){
      byStatus[c.status]=(byStatus[c.status]||0)+1;
      byType[c.type]=(byType[c.type]||0)+1;
      byWard[c.ward||"—"]=(byWard[c.ward||"—"]||0)+1;
      var d=(c.created_at||"").slice(0,10); byDay[d]=(byDay[d]||0)+1;
      if(c.status==="Closed"||c.status==="Citizen Feedback"){ rMs+=new Date(c.updated_at)-new Date(c.created_at); rN++; }
    });
    return {total:rows.length,open:rows.filter(function(c){return c.status!=="Closed";}).length,resolved:rN,
      avgResolutionHours:rN?+(rMs/rN/36e5).toFixed(1):null,byStatus:byStatus,byType:byType,byWard:byWard,byDay:byDay,
      ratings:rows.filter(function(c){return c.feedback_rating;}).map(function(c){return c.feedback_rating;})};
  }

  /* the api() the pages call — same routes, same shapes */
  window.api=function(path,opts){
    opts=opts||{};
    var body=opts.body; if(typeof body==="string"){ try{body=JSON.parse(body);}catch(e){body={};} }
    var m=(opts.method||"GET").toUpperCase();
    var s=load();
    function ok(v){ return Promise.resolve(v); }
    function err(code,status){ var e=new Error(code); e.data={error:code}; e.status=status||400; return Promise.reject(e); }

    if(path==="/meta") return ok({STAGES:STAGES,PRIORITIES:PRIORITIES,WARDS:WARDS,OFFICERS:OFFICERS});
    if(path==="/profile") return ok(profile(s));
    if(path==="/leaderboard"){
      var me=profile(s);
      var others=[["Priya S.",184],["Rahul K.",151],["Sneha P.",120],["Amit D.",95],["Kavya M.",72],["Vikram J.",41]];
      var rows=others.map(function(o){return {name:o[0],points:o[1]};}).concat([{name:me.name,points:s.points}]);
      rows.sort(function(a,b){return b.points-a.points;});
      return ok(rows.slice(0,10));
    }
    if(path==="/notifications") return ok(s.notifications.slice(0,30));
    if(path==="/notifications/read"&&m==="POST"){ s.notifications.forEach(function(n){n.read=1;}); save(s); return ok({ok:true}); }

    if(path==="/complaints"&&m==="GET") return ok(mine(s).slice().sort(function(a,b){return a.created_at<b.created_at?1:-1;}));
    if(path==="/complaints"&&m==="POST"){
      if(!body||!body.type) return err("type_required");
      if(body.photo&&!(typeof body.photo==="string"&&/^data:image\//.test(body.photo)&&body.photo.length<700000)) return err("bad_photo");
      s.cn+=7;
      var c={id:"WCS-"+s.cn,type:body.type,description:(body.description||"").slice(0,1000),
        priority:PRIORITIES.indexOf(body.priority)>=0?body.priority:"Medium",status:"Submitted",
        ward:body.lat!=null?wardFor(body.lat,body.lng):WARDS[4],officer:null,
        lat:body.lat!=null?body.lat:null,lng:body.lng!=null?body.lng:null,accuracy:body.accuracy||null,
        address:body.address||"",area:body.area||"",street:body.street||"",city:body.city||"",district:body.district||"",
        state:body.state||"",country:body.country||"",postcode:body.postcode||"",landmark:body.landmark||"",
        photo:body.photo||null,before_photo:null,after_photo:null,feedback_rating:null,
        created_at:now(),updated_at:now()};
      s.complaints.unshift(c);
      var pts=addPoints(s,10);
      notify(s,c.id,"🧾 Complaint submitted",c.id+" received. +10 Green Points (total "+pts+").");
      save(s); return ok(c);
    }
    var fb=path.match(/^\/complaints\/([^/]+)\/feedback$/);
    if(fb&&m==="POST"){
      var c1=find(s,decodeURIComponent(fb[1]));
      if(!c1) return err("not_found",404);
      if(c1.status!=="Cleaning Completed") return err("not_ready");
      var r=Math.min(5,Math.max(1,parseInt(body&&body.rating,10)||0)); if(!r) return err("rating_required");
      c1.feedback_rating=r; c1.feedback_text=(body.text||"").slice(0,500); c1.status="Citizen Feedback"; c1.updated_at=now();
      addPoints(s,5); notify(s,c1.id,c1.id+": feedback recorded","⭐ Thank you! +5 Green Points.");
      save(s); return ok(c1);
    }
    var tr=path.match(/^\/track\/(.+)$/);
    if(tr){
      var c2=find(s,decodeURIComponent(tr[1]));
      if(!c2) return err("not_found",404);
      return ok({id:c2.id,type:c2.type,status:c2.status,ward:c2.ward,area:c2.area,city:c2.city,
        created_at:c2.created_at,updated_at:c2.updated_at,priority:c2.priority,stages:STAGES});
    }
    if(path==="/admin/complaints"&&m==="GET"){
      var me2=profile(s);
      return ok(s.complaints.map(function(c){ return Object.assign({citizen_name:c.demo?"Demo Citizen "+c.id.slice(-2):me2.name,citizen_email:c.demo?"citizen@solapur.in":me2.email},c); }));
    }
    var ad=path.match(/^\/admin\/complaints\/([^/]+)$/);
    if(ad&&m==="PATCH"){
      var c3=find(s,decodeURIComponent(ad[1]));
      if(!c3) return err("not_found",404);
      if(body.ward!==undefined&&WARDS.indexOf(body.ward)>=0) c3.ward=body.ward;
      if(body.officer!==undefined){ c3.officer=OFFICERS.indexOf(body.officer)>=0?body.officer:null; if(c3.officer) notify(s,c3.id,c3.id+": officer assigned","👷 "+c3.officer+" is handling your complaint."); }
      ["before_photo","after_photo"].forEach(function(k){ if(body[k]!==undefined&&typeof body[k]==="string"&&/^data:image\//.test(body[k])&&body[k].length<700000) c3[k]=body[k]; });
      if(body.status!==undefined){
        var from=STAGES.indexOf(c3.status),to=STAGES.indexOf(body.status);
        if(to===-1) return err("bad_status");
        if(to!==from+1){ save(s); return err("out_of_order"); }
        c3.status=body.status;
        if(NOTES[c3.status]) notify(s,c3.id,c3.id+": "+c3.status,NOTES[c3.status]);
        if(c3.status==="Closed"&&!c3.demo) addPoints(s,15);
      }
      c3.updated_at=now(); save(s); return ok(c3);
    }
    if(path==="/admin/analytics") return ok(analytics(s));
    return err("not_found",404);
  };

  /* demo session helpers */
  window.demoUser=function(){ return load().user; };
  window.demoSignIn=function(name,provider){
    var s=load();
    s.user={name:(name||"Demo Citizen").slice(0,60),email:(name?name.toLowerCase().replace(/[^a-z0-9]+/g,".")+"@civicai.in":"demo@civicai.in"),provider:provider||"demo",picture:null};
    save(s); location.href="dashboard.html";
  };
  window.demoLogout=function(){ var s=load(); s.user=null; save(s); location.href="login.html"; };
  window.demoReset=function(){ try{localStorage.removeItem(KEY);}catch(e){} location.href="index.html"; };

  /* auth gate for app pages */
  window.requireDemoAuth=function(){
    if(!load().user){ location.href="login.html"; }
  };
})();
