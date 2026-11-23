

(function () {
  const DEFAULT_HTTP = 'http://localhost:8000';
  let raw = new URLSearchParams(location.search).get('server');
  try {
    if (raw === 'local') { localStorage.removeItem('echo_server'); raw = null; }
    else if (raw) localStorage.setItem('echo_server', raw);
    else raw = localStorage.getItem('echo_server');
  } catch (e) {  }

  let http = DEFAULT_HTTP;
  if (raw) {
    http = raw.replace(/^ws/, 'http').replace(/\/ws\/pose\/?$/, '').replace(/\/+$/, '');
    if (!/^https?:\/\
  }
  window.ECHO_CONFIG = {
    apiBase: http,
    wsUrl: http.replace(/^http/, 'ws') + '/ws/pose',
    explicit: !!raw,
  };
})();
