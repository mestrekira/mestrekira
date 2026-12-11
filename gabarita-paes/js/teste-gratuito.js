/* Apenas informa o prazo; a autorização é sempre verificada pelo backend. */
(() => {
  'use strict';
  function init() {
    if (document.getElementById('signup-trial-notice')) return;
    const main = document.querySelector('main');
    if (!main || !window.api?.get || !window.api?.getToken) return;
    let status = null, loading = false, tokenUsed = null;
    const panel = document.createElement('section');
    panel.id = 'signup-trial-notice'; panel.className = 'card'; panel.hidden = true;
    panel.setAttribute('aria-label', 'Período de teste gratuito');
    main.prepend(panel);
    function render() {
      const token = window.api.getToken();
      const end = Date.parse(status?.trialEndsAt || '');
      if (!token || token !== tokenUsed || status?.accessReason !== 'TRIAL' ||
          status.canAccess !== true || !Number.isFinite(end) || end <= Date.now()) {
        panel.hidden = true; return;
      }
      const title = document.createElement('h2'); title.textContent = 'Seu teste gratuito está ativo';
      const message = document.createElement('p');
      const date = new Date(end).toLocaleString('pt-BR', {timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
      message.textContent = `Você tem acesso integral até ${date} (horário de Brasília). Após esse prazo, os recursos gratuitos permanecem disponíveis; para continuar com acesso integral, será necessário assinar. Não há cobrança automática.`;
      panel.replaceChildren(title, message); panel.hidden = false;
    }
    async function load() {
      if (loading) return;
      const token = window.api.getToken();
      if (!token) { status = null; tokenUsed = null; render(); return; }
      loading = true;
      try {
        const result = await window.api.get('/payments/status');
        if (window.api.getToken() === token) { status = result; tokenUsed = token; }
      } catch (_) { status = null; }
      finally { loading = false; render(); }
    }
    load();
    setInterval(render, 60000);
    setInterval(() => { if (!document.hidden) load(); }, 300000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
