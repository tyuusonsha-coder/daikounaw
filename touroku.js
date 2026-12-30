/* 代行NOWに登録してくれた業者を、運転代行の電話帳（ナウページ）で目立たせる。
   companies の license_no（認定番号）が入っている業者だけが対象。中さんが認定番号を確かめて入れたら、ページを作り直さなくても次に開いたときから出る。
   - 地域ページ（denwacho-<地域>.html）：緑の「代行NOW登録」印、電話ボタン、料金、受付中・空車を出し、掲載元（代行なう）と電話帳プラス（PR）の下に並べる
     companies.areas に「中央区」などがあれば、営業所がほかの地域でもその地域のページに出す（無料。中さんが決めた業者だけ入れる）
   - 業者ページ（gyosha-<番号>.html）：上に登録業者の枠を出し、電話番号・料金の欄を埋める
   - 電話帳のトップ（denwacho.html）：登録業者の一覧を出す
   電話帳プラス（有料・黄色の PR 枠）とは別の、無料の印。PR 枠に出ている業者の重ねた行（.plusdup）にはさわらない。 */
(function(){
  var URL="https://kjfmcpwstubgezebmstt.supabase.co/rest/v1/companies?select=id,name,phone,license_no,areas,base_fare,per_km,price_note,hours,is_open,free_cars,status_updated_at&license_no=not.is.null";
  var K="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqZm1jcHdzdHViZ2V6ZWJtc3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1ODU3MTksImV4cCI6MjA5NDE2MTcxOX0.GF5QPVI4AUCfIqdmApplwOAEDBoESZTfadi-hbOb7Gs";
  var OWN="901131"; /* 代行なう（掲載元）は別の表示があるので除く */
  var GREEN="#3ddc84";

  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function num(s){var m=String(s||"").replace(/[０-９]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xfee0)}).match(/(\d{6})/);return m?m[1]:""}
  function yen(n){return Number(n).toLocaleString("ja-JP")}
  function fare(c){
    /* price_note は料金の書き方（円を含む短い文）のときだけ使う。中のメモが出ないように */
    if(c.price_note&&c.price_note.length<=30&&/\d[\d,]*円/.test(c.price_note)&&!/登録|了承|代理/.test(c.price_note))return c.price_note;
    if(c.base_fare)return "初乗り"+yen(c.base_fare)+"円"+(c.per_km?"・1kmごと"+yen(c.per_km)+"円":"");
    return "";
  }
  function status(c){
    var t=c.status_updated_at?Date.parse(c.status_updated_at):0;
    if(!t||Date.now()-t>24*3600*1000)return "";
    if(!c.is_open)return '<span class="tr-st off">受付停止中</span>';
    return '<span class="tr-st on">受付中'+(c.free_cars>0?"・空車"+c.free_cars+"台":"")+'</span>';
  }
  function tel(c){return String(c.phone||"").replace(/[^\d+]/g,"")}
  function badge(){return '<span class="tr-badge">代行NOW登録</span>'}

  function css(){
    var st=document.createElement("style");
    st.textContent=
      ".co.touroku{border-color:"+GREEN+";box-shadow:inset 4px 0 0 "+GREEN+";background:linear-gradient(90deg,rgba(61,220,132,.10),transparent 60%),var(--panel)}"+
      ".tr-badge{display:inline-block;font-size:10.5px;font-weight:900;color:#06210f;background:"+GREEN+";border-radius:4px;padding:1px 6px;margin-right:6px;vertical-align:2px}"+
      ".tr-st{display:inline-block;font-size:11px;font-weight:900;border-radius:999px;padding:1px 8px;margin-left:6px;vertical-align:1px}"+
      ".tr-st.on{background:rgba(61,220,132,.18);color:"+GREEN+"}.tr-st.off{background:rgba(255,255,255,.08);color:var(--tx2)}"+
      ".tr-head{margin:4px 16px 8px;font-size:12px;font-weight:800;color:var(--tx2);line-height:1.6}"+
      ".tr-head b{color:"+GREEN+"}"+
      ".tr-box{margin:14px 14px 0;border:1px solid "+GREEN+";border-radius:12px;padding:13px 14px;background:linear-gradient(90deg,rgba(61,220,132,.10),transparent 70%)}"+
      ".tr-box .sub{font-size:12px;color:var(--tx2);margin-top:4px;font-weight:700}"+
      ".tr-box .acts{display:flex;gap:8px;margin-top:10px}"+
      ".tr-box .acts a{flex:1;text-align:center;text-decoration:none;font-size:13px;font-weight:800;border:1px solid var(--line);border-radius:10px;padding:10px 6px;color:var(--tx)}"+
      ".tr-box .acts a.tel{background:var(--yel);color:var(--ink);border-color:var(--yel)}";
    document.head.appendChild(st);
  }

  /* 地域ページの1行を登録業者の見た目にする */
  function decorate(card,c,n){
    card.classList.add("touroku");
    var nm=card.querySelector(".nm"), sub=card.querySelector(".sub"), acts=card.querySelector(".acts");
    if(nm&&!nm.querySelector(".tr-badge"))nm.innerHTML=badge()+nm.innerHTML+status(c);
    var f=fare(c);
    if(sub&&f&&sub.textContent.indexOf("初乗り")<0)sub.innerHTML+= "｜"+esc(f);
    if(acts){
      var detail=acts.querySelector('a[href^="gyosha-"]');
      var h='<a class="tel" href="tel:'+esc(tel(c))+'" data-co="'+esc(c.id)+'">電話する</a>';
      h+=detail?'<a href="'+esc(detail.getAttribute("href"))+'">料金・営業時間</a>':'<a href="gyosha-'+n+'.html">料金・くわしく</a>';
      if(tel(c))acts.innerHTML=h;
    }
  }

  /* companies.areas の地域名（例：中央区）が、このページの地域（例：福岡市中央区）に当たるか */
  function inArea(c,pageArea){
    return (c.areas||[]).some(function(a){
      a=String(a||"").trim();
      return a.length>=2&&(pageArea===a||pageArea==="福岡市"+a||pageArea==="北九州市"+a);
    });
  }
  /* 営業所はほかの地域だが、companies.areas でこの地域も受け持つ登録業者の行を作る */
  function extraCard(c,n,home){
    var el=document.createElement("div"), f=fare(c);
    el.className="co touroku extra";
    el.innerHTML='<div class="nm">'+badge()+esc(c.name)+status(c)+'</div>'+
      '<div class="sub">営業所 '+esc(home||"")+'｜認定番号 第'+n+'号'+(f?"｜"+esc(f):"")+'</div>'+
      '<div class="acts"><a class="tel" href="tel:'+esc(tel(c))+'" data-co="'+esc(c.id)+'">電話する</a><a href="gyosha-'+n+'.html">料金・くわしく</a></div>';
    return el;
  }

  function areaPage(map,homeArea){
    var cards=[].slice.call(document.querySelectorAll(".co")).filter(function(el){
      return !el.classList.contains("pr")&&!el.classList.contains("plusdup")&&el.querySelector(".sub");
    });
    var hits=[], here={};
    cards.forEach(function(el){
      var n=num(el.querySelector(".sub").textContent);
      if(n)here[n]=1;
      if(n&&n!==OWN&&map[n]){decorate(el,map[n],n);hits.push(el)}
    });
    var pageArea=cards[0]?cards[0].querySelector(".sub").textContent.split("｜")[0].trim():"";
    if(pageArea)Object.keys(map).forEach(function(n){
      var c=map[n];
      if(!here[n]&&tel(c)&&inArea(c,pageArea))hits.push(extraCard(c,n,homeArea[n]));
    });
    if(!hits.length)return;
    /* 並び：掲載元（代行なう）→ 電話帳プラス（PR）→ 代行NOW登録 → そのほか */
    var all=[].slice.call(document.querySelectorAll(".co")), anchor=null;
    all.forEach(function(el){if(el.classList.contains("pr"))anchor=el});
    var head=document.createElement("div");
    head.className="tr-head";
    head.innerHTML='<b>代行NOW登録</b>の業者は、料金と受付状況を代行NOWに載せている業者です。電話ですぐ頼めます。';
    var first=cards[0];
    if(anchor)anchor.parentNode.insertBefore(head,anchor.nextSibling);
    else if(first)first.parentNode.insertBefore(head,first);
    else return;
    var at=head;
    hits.forEach(function(el){at.parentNode.insertBefore(el,at.nextSibling);at=el});
  }

  function gyoshaPage(map){
    var m=location.pathname.match(/gyosha-(\d{6})/);
    if(!m||m[1]===OWN||!map[m[1]])return;
    var c=map[m[1]], cover=document.querySelector(".cover");
    if(!cover)return;
    var f=fare(c), box=document.createElement("div");
    box.className="tr-box";
    box.innerHTML='<div class="nm" style="font-size:15px;font-weight:900">'+badge()+'代行NOWに登録している業者です'+status(c)+'</div>'+
      '<div class="sub">'+(f?esc(f)+"｜":"")+'料金と受付状況は代行NOWの登録内容です</div>'+
      (tel(c)?'<div class="acts"><a class="tel" href="tel:'+esc(tel(c))+'" data-co="'+esc(c.id)+'">電話する</a><a href="g.html?id='+encodeURIComponent(c.id)+'">代行NOWで見る</a></div>':"");
    cover.parentNode.insertBefore(box,cover.nextSibling);
    [].slice.call(document.querySelectorAll("table.dt tr")).forEach(function(tr){
      var th=tr.querySelector("th"), td=tr.querySelector("td");
      if(!th||!td)return;
      /* 登録内容の写しの欄は、いまの登録内容で上書きする */
      var reg=td.getAttribute("data-reg");
      if(reg==="hours"&&c.hours){td.textContent=c.hours;return}
      if(!reg&&td.textContent.indexOf("未掲載")<0)return;
      if(th.textContent==="電話番号"&&tel(c)&&td.textContent.replace(/[^\d]/g,"")!==tel(c).replace(/[^\d]/g,""))td.innerHTML='<a href="tel:'+esc(tel(c))+'" data-co="'+esc(c.id)+'">'+esc(c.phone)+'</a>（代行NOWに登録）';
      if(th.textContent.indexOf("料金")===0&&f)td.textContent=f+"（代行NOWに登録）";
    });
  }

  function topPage(list){
    var sec=document.querySelector(".sec");
    if(!sec||!list.length)return;
    var wrap=document.createElement("div");
    wrap.className="sec";
    wrap.innerHTML='<h2>'+badge()+'代行NOWに登録している業者</h2>'+
      '<p class="tr-head" style="margin:0 0 10px">料金と受付状況を代行NOWに載せている業者です。電話ですぐ頼めます。</p>'+
      list.map(function(x){var c=x.c,f=fare(c);
        return '<div class="co touroku" style="margin:0 0 10px"><div class="nm">'+badge()+esc(c.name)+status(c)+'</div>'+
          '<div class="sub">'+esc(x.area)+'｜認定番号 第'+x.n+'号'+(f?"｜"+esc(f):"")+'</div>'+
          '<div class="acts">'+(tel(c)?'<a class="tel" href="tel:'+esc(tel(c))+'" data-co="'+esc(c.id)+'">電話する</a>':"")+'<a href="gyosha-'+x.n+'.html">くわしく</a></div></div>';
      }).join("");
    sec.parentNode.insertBefore(wrap,sec);
  }

  function run(rows){
    var map={},list=[];
    (rows||[]).forEach(function(c){var n=num(c.license_no);if(n&&n!==OWN)map[n]=c});
    var keys=Object.keys(map);
    if(!keys.length)return;
    css();
    var p=location.pathname;
    if(/gyosha-\d{6}/.test(p))return gyoshaPage(map);
    if(/denwacho(\.html)?$|denwacho\/?$/.test(p)){
      /* 地域名は電話帳のデータから引く */
      fetch("/data/daikou/fukuoka.json").then(function(r){return r.json()}).then(function(d){
        var area={};(d.rows||[]).forEach(function(r){area[r.nintei]=r.area});
        keys.forEach(function(n){list.push({n:n,c:map[n],area:area[n]||""})});
        topPage(list);
      }).catch(function(){});
      return;
    }
    /* 受け持ち地域（companies.areas）がある業者がいるときだけ、営業所の地域名を電話帳のデータから引く */
    var needHome=keys.some(function(n){return (map[n].areas||[]).length});
    if(!needHome)return areaPage(map,{});
    fetch("/data/daikou/fukuoka.json").then(function(r){return r.json()}).then(function(d){
      var home={};(d.rows||[]).forEach(function(r){home[r.nintei]=r.area});
      areaPage(map,home);
    }).catch(function(){areaPage(map,{})});
  }

  function go(){
    fetch(URL,{headers:{apikey:K,Authorization:"Bearer "+K}}).then(function(r){return r.ok?r.json():[]}).then(run).catch(function(){});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
})();
