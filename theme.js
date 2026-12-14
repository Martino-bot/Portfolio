(() => {
  const root = document.documentElement;
  const key = 'portfolio-view';
  const stored = () => {
    try { return localStorage.getItem(key) === 'ai' ? 'light' : 'dark'; }
    catch { return 'dark'; }
  };
  root.dataset.theme = stored();
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M12 3C13.5 11 15 13 22 14.5C15 16 13.5 18 12 26C10.5 18 9 16 2 14.5C9 13 10.5 11 12 3Z"/><path fill="currentColor" stroke="none" d="M22 0C22.7 4 23.6 5 27 5.8C23.6 6.5 22.7 7.6 22 11.5C21.2 7.6 20.5 6.5 17 5.8C20.5 5 21.2 4 22 0Z"/></svg>';
    function sync(theme) {
      root.dataset.theme = theme;
      button.title = theme === 'light' ? 'Switch to normal mode' : 'Switch to AI mode';
      button.setAttribute('aria-pressed',String(theme === 'light'));
      button.setAttribute('aria-label', 'AI mode');
      window.dispatchEvent(new Event('portfolio-themechange'));
    }
    button.addEventListener('click', event => {
      event.stopPropagation();
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(key, next === 'light' ? 'ai' : 'normal'); } catch { /* Session-only when storage is disabled. */ }
      sync(next);
    });
    sync(root.dataset.theme);
    document.querySelector('body > header nav').append(button);
    window.addEventListener('pageshow', event => { if (event.persisted) sync(stored()); });
    window.addEventListener('storage', event => { if (event.key === key) sync(stored()); });
  });
})();
