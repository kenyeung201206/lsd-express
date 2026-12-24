// Keep the page the reader wanted, and show the error message after a wrong password.
(() => {
  const p = new URLSearchParams(location.search);
  const next = p.get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) document.getElementById('next').value = next;
  if (p.get('error')) document.getElementById('err').hidden = false;
})();
