(() => {
  const root = document.documentElement;
  const key = 'portfolio-theme';
  const stored = () => {
    try { return localStorage.getItem(key) === 'light' ? 'light' : 'dark'; }
    catch { return 'dark'; }
  };
  root.dataset.theme = stored();
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g class="sun"><circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g><path class="moon" d="M20.7 14.3A9 9 0 0 1 9.7 3.2a9 9 0 1 0 11 11.1Z"/></svg>';
    function sync(theme) {
      root.dataset.theme = theme;
      button.title = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
      button.setAttribute('aria-label', button.title);
      window.dispatchEvent(new Event('portfolio-themechange'));
    }
    button.addEventListener('click', event => {
      event.stopPropagation();
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(key, next); } catch { /* Session-only when storage is disabled. */ }
      sync(next);
    });
    sync(root.dataset.theme);
    document.querySelector('body > header nav').append(button);
    window.addEventListener('pageshow', event => { if (event.persisted) sync(stored()); });
    window.addEventListener('storage', event => { if (event.key === key) sync(stored()); });
  });
})();
