// Sincronizar com o robô: ao abrir (se os números tiverem mais de 10 min) ou no botão "Atualizar".
(() => {
  const TOK = window.GATILHO, G0 = window.__GERADO || 0;
  if (!TOK) return;
  const API = 'https://api.github.com/repos/alojaatevoce/';
  const H = { Authorization: 'Bearer ' + TOK, 'X-GitHub-Api-Version': '2022-11-28' };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
               set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  // tempo esperado em segundos: média das últimas 5 sincronizações (medido: ~20-30 s)
  let durs = []; try { durs = JSON.parse(ls.get('painel_sync_durs') || '[]'); } catch (e) {}
  let estimado = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 25;

  const css = document.createElement('style');
  css.textContent = `
  #sync{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;
    width:min(420px,calc(100vw - 24px));background:#20242a;border:1px solid #2d333b;border-radius:16px;padding:14px 16px;
    box-shadow:0 12px 40px rgba(0,0,0,.45);color:#e4e6ea;font:14px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
    transition:opacity .3s,transform .3s}
  #sync.fora{opacity:0;transform:translate(-50%,20px);pointer-events:none}
  #sync .l1{display:flex;justify-content:space-between;align-items:center;gap:10px}
  #sync .tx{font-weight:600}
  #sync .tm{color:#8f969f;font-variant-numeric:tabular-nums;font-size:13px}
  #sync .tr{height:6px;background:#2d333b;border-radius:9px;margin-top:10px;overflow:hidden}
  #sync .ch{height:100%;width:0;background:linear-gradient(90deg,#4a90e2,#6aa8ec);border-radius:9px;transition:width .4s linear}
  #sync .sb{color:#8f969f;font-size:12px;margin-top:6px}
  #sync.ok .ch{background:#2fae8d} #sync.erro .ch{background:#e0524f}
  #btn-sync{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:59;
    width:52px;height:52px;border-radius:50%;border:1px solid #2d333b;background:#4a90e2;color:#fff;display:grid;place-items:center;
    box-shadow:0 8px 24px rgba(0,0,0,.4);cursor:pointer}
  #btn-sync svg{width:22px;height:22px}
  #btn-sync[hidden]{display:none}`;
  document.head.appendChild(css);
  const box = document.createElement('div');
  box.id = 'sync'; box.className = 'fora';
  box.innerHTML = '<div class="l1"><span class="tx">Sincronizando com o robô…</span><span class="tm"></span></div><div class="tr"><div class="ch"></div></div><div class="sb">Buscando os números novos de todas as contas</div>';
  const btn = document.createElement('button');
  btn.id = 'btn-sync'; btn.title = 'Atualizar agora';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
  document.body.append(box, btn);
  const $ = s => box.querySelector(s);

  let rodando = false;
  async function sincroniza() {
    if (rodando) return;
    rodando = true; btn.hidden = true;
    box.className = ''; $('.tx').textContent = 'Sincronizando com o robô…'; $('.sb').textContent = 'Buscando os números novos de todas as contas';
    if (window.painelFalhou) window.painelFalhou('');
    const t0 = Date.now();
    const relogio = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      $('.ch').style.width = Math.min(95, s / estimado * 95) + '%';
      const falta = Math.round(estimado - s);
      $('.tm').textContent = falta > 0 ? `~${falta} s` : `quase lá… ${Math.round(s)} s`;
    }, 250);
    const fim = (ok, msg) => {
      clearInterval(relogio); rodando = false;
      box.className = ok ? 'ok' : 'erro'; $('.ch').style.width = '100%';
      $('.tx').textContent = msg; $('.tm').textContent = ''; $('.sb').textContent = ok ? '' : 'Os números mostrados são da última atualização.';
      if (!ok && window.painelFalhou) window.painelFalhou('Não consegui buscar os números novos.');   // faixa vermelha no topo, não some
      if (!ok) setTimeout(() => { box.className = 'fora'; btn.hidden = false; }, 5000);
    };
    try {
      ls.set('painel_sync_pedido', Date.now());
      const r = await fetch(API + 'painel-dados/actions/workflows/painel.yml/dispatches',
        { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) });
      if (!r.ok) throw new Error('partida ' + r.status);
      while ((Date.now() - t0) / 1000 < 240) {
        await new Promise(r => setTimeout(r, 2000));
        try {
          const q = await fetch(API + 'painel/contents/dados.json?t=' + Date.now(),
            { headers: { ...H, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
          if (!q.ok) continue;
          const p = await q.json();
          if (p.gerado > G0) {
            const dur = Math.round((Date.now() - t0) / 1000);
            durs = [...durs, dur].slice(-5); ls.set('painel_sync_durs', JSON.stringify(durs));
            try { sessionStorage.setItem('painel_pacote', JSON.stringify(p)); } catch (e) {}
            fim(true, 'Atualizado!');
            setTimeout(() => location.reload(), 600);
            return;
          }
        } catch (e) {}
      }
      fim(false, 'O robô demorou demais. Tente de novo daqui a pouco.');
    } catch (e) {
      fim(false, 'Não consegui chamar o robô agora.');
    }
  }
  btn.onclick = sincroniza;
  // ao abrir: sincroniza sozinho se os números tiverem mais de 10 minutos (e não pediu há pouco)
  const idade = Date.now() / 1000 - G0, pedido = +ls.get('painel_sync_pedido') || 0;
  if (idade > 600 && Date.now() - pedido > 120000) sincroniza();
})();
