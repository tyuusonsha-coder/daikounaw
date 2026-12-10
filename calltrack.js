/* 電話ボタンが押された回数を記録する（call_logs）。電話は止めずにそのままかける。
   ナウページ・運転代行の電話帳・業者ページで読み込む。電話帳プラスの「電話回数レポート」の元データ。 */
(function(){
  var K="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqZm1jcHdzdHViZ2V6ZWJtc3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1ODU3MTksImV4cCI6MjA5NDE2MTcxOX0.GF5QPVI4AUCfIqdmApplwOAEDBoESZTfadi-hbOb7Gs";
  document.addEventListener('click', function(e){
    var t=e.target;
    while(t&&t!==document){
      if(t.tagName==='A'&&(t.getAttribute('href')||'').indexOf('tel:')===0){
        try{
          fetch("https://kjfmcpwstubgezebmstt.supabase.co/rest/v1/call_logs",{method:"POST",keepalive:true,
            headers:{"apikey":K,"Authorization":"Bearer "+K,"Content-Type":"application/json","Prefer":"return=minimal"},
            body:JSON.stringify({company_id:t.getAttribute('data-co')||null,phone:t.getAttribute('href').slice(4),page:location.pathname})}).catch(function(){});
        }catch(x){}
        return;
      }
      t=t.parentNode;
    }
  }, true);
})();
