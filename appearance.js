(() => {
  const root = document.documentElement;
  root.dataset.theme = 'light';
  root.style.colorScheme = 'light';
  document.addEventListener('DOMContentLoaded', () => {
    root.dataset.theme = 'light';
    const frame = document.querySelector('.asset-lifecycle-frame');
    if (frame?.contentDocument) {
      frame.contentDocument.documentElement.dataset.theme = 'light';
    }
  });
})();
