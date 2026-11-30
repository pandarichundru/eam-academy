(() => {
  const key = 'eam3:appearance';
  const root = document.documentElement;
  function storedMode() {
    try { return localStorage.getItem(key) === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
  }
  function apply(mode) {
    root.dataset.theme = mode;
    const frame = document.querySelector('.asset-lifecycle-frame');
    if (frame?.contentDocument) frame.contentDocument.documentElement.dataset.theme = mode;
    for (const button of document.querySelectorAll('button[data-appearance]')) {
      button.setAttribute('aria-pressed', String(mode === 'dark'));
      button.title = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    }
  }
  apply(storedMode());
  document.addEventListener('DOMContentLoaded', () => apply(root.dataset.theme));
  document.addEventListener('click', event => {
    if (!event.target.closest('button[data-appearance]')) return;
    const mode = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(key, mode); } catch {}
    apply(mode);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(storedMode());
  });
})();
