/** Blendet die Ladeseite aus index.html sanft aus, sobald die App bereit ist */
export function ladeseiteWeg() {
  const el = document.getElementById('lade')
  if (!el || el.classList.contains('weg')) return
  el.classList.add('weg')
  setTimeout(() => el.remove(), 400)
}
