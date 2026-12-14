// Configurar e validar este domínio no Render e no DNS antes de publicar.
const API_BASE = 'https://api-gabarita.mestrekira.com.br';
const SESSION_MARKER_KEY = 'gabarita_browser_session';
const BROWSER_HEADERS = { 'X-Gabarita-Session': '1' };

window.api = {
  BASE_URL: API_BASE,
  getToken() {
    // A marca é apenas um estado de interface; não permite autenticação.
    return localStorage.getItem('token') || localStorage.getItem(SESSION_MARKER_KEY);
  },

  setToken(token) {
    localStorage.setItem('token', token);
  },

  clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem(SESSION_MARKER_KEY);
    localStorage.removeItem('user');
    window.location.replace('login.html');
  },

  async browserLogin(email, password) {
    const response = await fetch(`${API_BASE}/auth/browser-login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...BROWSER_HEADERS },
      body: JSON.stringify({ email, password }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Não foi possível entrar.');
    if (result.ok === false || result.error) return result;
    if (!result.user?.id) throw new Error('Não foi possível confirmar o usuário.');

    // A resposta do login não prova que o navegador aceitou o cookie.
    // Confirma a sessão usando somente o cookie, sem enviar token legado.
    const probe = await fetch(`${API_BASE}/users/me`, {
      credentials: 'include',
      cache: 'no-store',
      headers: BROWSER_HEADERS,
    });
    const profile = probe.ok ? await probe.json() : null;
    if (!probe.ok || !profile?.id || String(profile.id) !== String(result.user.id)) {
      throw new Error('Não foi possível confirmar o login seguro. Confira se os cookies estão permitidos e tente novamente.');
    }

    const marker = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    localStorage.setItem(SESSION_MARKER_KEY, marker);
    localStorage.removeItem('token');
    return result;
  },

  async logout() {
    const token = localStorage.getItem('token');
    try {
      if (this.getToken()) {
        const response = await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: { ...BROWSER_HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
        if (!response.ok && response.status !== 401) {
          console.warn('Não foi possível confirmar o encerramento da sessão no servidor.');
        }
      }
    } catch (error) {
      console.warn('Sem conexão para encerrar a sessão no servidor.', error);
    } finally {
      this.clearSession();
    }
  },

  async request(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json',
      ...BROWSER_HEADERS,
      ...(options.headers || {}),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        credentials: 'include',
        headers,
      });

      if (response.status === 401) {
        if (!endpoint.includes('/auth/login')) {
          this.clearSession();
          return null;
        }
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Ocorreu um erro na requisição.');
      }

      return data;
    } catch (error) {
      console.error(`[API Error] ${endpoint}:`, error);
      throw error;
    }
  },

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  patch(endpoint, body) {
    return this.request(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
  },

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
};
