// Runs before paint: apply the saved theme (dark 夜報 is the default).
try { if (localStorage.getItem('lsd:theme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) {}
