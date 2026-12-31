/* 業者ログイン（共通）：登録した電話番号だけで入れる。
   電話番号の下8けたで業者を探す（サーバーの確認 _tel_ok と同じ決まり）。
   1社だけ見つかればそのままログイン、同じ番号の業者が複数あれば選んでもらう。
   ログインできたら、この端末に業者IDと電話番号を覚える（st_id / st_tel：status.html・jutyu.html と共通）。 */
(function(){
  var SB = "https://kjfmcpwstubgezebmstt.supabase.co/rest/v1/";
  var SK = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqZm1jcHdzdHViZ2V6ZWJtc3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1ODU3MTksImV4cCI6MjA5NDE2MTcxOX0.GF5QPVI4AUCfIqdmApplwOAEDBoESZTfadi-hbOb7Gs";
  var H = {"apikey":SK, "Authorization":"Bearer "+SK};
  function dg(s){ return String(s||"").replace(/[^0-9０-９]/g,"").replace(/[０-９]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-65248)}); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(m){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]}); }
  function ls(k,v){ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(e){ return null; } }

  var cache = null;
  async function companies(){
    if (cache) return cache;
    var r = await fetch(SB + "companies?select=id,name,phone&order=name.asc", {headers:H});
    var d = await r.json();
    cache = Array.isArray(d) ? d : [];
    return cache;
  }
  async function find(tel){
    var t = dg(tel);
    if (t.length < 8) return [];
    var list = await companies();
    return list.filter(function(c){ var p = dg(c.phone); return p.length >= 8 && p.slice(-8) === t.slice(-8); });
  }
  function save(c, tel){ ls("st_id", String(c.id)); ls("st_tel", String(tel)); }
  function logout(){ ls("st_id", null); ls("st_tel", null); }
  /* 今この端末で入っている業者（電話番号を確かめ直す）。入っていなければ null */
  async function current(){
    var id = ls("st_id"), tel = ls("st_tel");
    if (!id || !tel) return null;
    try{
      var r = await fetch(SB + "companies?id=eq." + encodeURIComponent(id) + "&select=*", {headers:H});
      var d = await r.json();
      var c = d && d[0];
      if (c && dg(c.phone).length >= 8 && dg(c.phone).slice(-8) === dg(tel).slice(-8)) return c;
    }catch(e){}
    return null;
  }

  /* ログインの枠を el に描く。入れたら onOk(company) を呼ぶ */
  function form(el, onOk){
    el.innerHTML =
      '<div style="font-size:18px;font-weight:900;margin-bottom:6px">🔑 業者ログイン</div>' +
      '<div style="font-size:13px;color:#8FA3BF;line-height:1.7;margin-bottom:12px">代行NOWに登録した<b style="color:#E8EEF7">電話番号を入れるだけ</b>で入れます。パスワードはいりません。</div>' +
      '<input id="gl_tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="例：090-1234-5678" ' +
        'style="width:100%;font-size:20px;padding:15px;border-radius:12px;border:1px solid #22385A;background:#0B1220;color:#E8EEF7;font-weight:700;letter-spacing:.03em">' +
      '<button id="gl_go" style="display:block;width:100%;border:0;border-radius:14px;padding:17px;font-size:18px;font-weight:900;margin-top:10px;cursor:pointer;background:#00e5ff;color:#041018">ログイン</button>' +
      '<div id="gl_msg" style="font-size:13px;margin-top:12px;line-height:1.7"></div>';
    var tel = el.querySelector("#gl_tel"), go = el.querySelector("#gl_go"), msg = el.querySelector("#gl_msg");
    var saved = ls("st_tel"); if (saved) tel.value = saved;
    async function run(){
      var v = tel.value.trim();
      if (dg(v).length < 10){ msg.innerHTML = '<span style="color:#FF5A5A">電話番号を市外局番から入れてください。</span>'; return; }
      go.disabled = true; go.textContent = "確認しています…"; msg.textContent = "";
      var hit = [];
      try{ hit = await find(v); }catch(e){
        go.disabled = false; go.textContent = "ログイン";
        msg.innerHTML = '<span style="color:#FF5A5A">通信できませんでした。電波の良い所で、もう一度押してください。</span>'; return;
      }
      go.disabled = false; go.textContent = "ログイン";
      if (hit.length === 1){ save(hit[0], v); onOk(hit[0]); return; }
      if (hit.length > 1){
        msg.innerHTML = '<div style="color:#8FA3BF;margin-bottom:6px">この番号の業者が' + hit.length + '社あります。どちらですか？</div>' +
          hit.map(function(c, i){ return '<button data-i="' + i + '" style="display:block;width:100%;margin-top:8px;padding:14px;border-radius:12px;border:1px solid #22385A;background:#142338;color:#E8EEF7;font-size:16px;font-weight:800;cursor:pointer">' + esc(c.name) + '</button>'; }).join("");
        Array.prototype.forEach.call(msg.querySelectorAll("button[data-i]"), function(b){
          b.onclick = function(){ var c = hit[Number(b.getAttribute("data-i"))]; save(c, v); onOk(c); };
        });
        return;
      }
      msg.innerHTML = '<span style="color:#FF5A5A">この電話番号で登録された業者が見つかりません。</span><br>' +
        '登録のときに入れた電話番号（会社の番号）でお試しください。<br>' +
        'まだ登録していない方は <a href="/touroku.html" style="color:#FFB020;font-weight:800">こちらから無料登録</a>。<br>' +
        '分からない時は 代行なう（中） <a href="tel:05017243179" style="color:#00e5ff;font-weight:800">050-1724-3179</a> へお電話ください。';
    }
    go.onclick = run;
    tel.addEventListener("keydown", function(e){ if (e.key === "Enter") run(); });
  }

  window.GyoshaLogin = { form: form, current: current, find: find, logout: logout, dg: dg };
})();
