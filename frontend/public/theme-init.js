// Executado antes do React: aplica as preferências de acessibilidade salvas neste navegador.
(function () {
  try {
    var p = JSON.parse(localStorage.getItem('securecheck:prefs') || '{}');
    var root = document.documentElement;
    var dark = p.theme === 'dark' || ((!p.theme || p.theme === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('dark', dark);
    root.classList.toggle('high-contrast', !!p.highContrast);
    root.classList.toggle('reduce-motion', !!p.reduceMotion);
    if (p.fontScale) root.style.fontSize = Math.round(p.fontScale * 100) + '%';
  } catch (e) {
    /* preferências inválidas: usa o padrão */
  }
})();
