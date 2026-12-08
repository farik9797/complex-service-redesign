// Page chrome: icons, submenus, the prototype form.
window.lucide?.createIcons();

document.querySelectorAll('.has-sub > button').forEach((b) => {
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.has-sub > button').forEach((o) => {
      o.setAttribute('aria-expanded', 'false');
      o.parentElement.classList.remove('is-open');
    });
    b.setAttribute('aria-expanded', String(open));
    b.parentElement.classList.toggle('is-open', open);
  });
});
document.addEventListener('click', (e) => {
  if (e.target.closest('.has-sub')) return;
  document.querySelectorAll('.has-sub > button[aria-expanded="true"]').forEach((b) => {
    b.setAttribute('aria-expanded', 'false');
    b.parentElement.classList.remove('is-open');
  });
});

const form = document.querySelector('#zayavka form');
if (form) {
  const note = document.getElementById('form-note');
  const file = form.querySelector('input[type="file"]');
  const fileName = document.getElementById('file-name');
  const fileLabel = fileName?.textContent;
  file?.addEventListener('change', () => { fileName.textContent = file.files[0]?.name || fileLabel; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let bad = null;
    form.querySelectorAll('[required]').forEach((f) => {
      const empty = !f.value.trim();
      f.setAttribute('aria-invalid', String(empty));
      if (empty && !bad) bad = f;
    });
    if (bad) { note.textContent = 'Заполните отмеченные поля.'; bad.focus(); return; }
    note.textContent = 'Это прототип: заявка никуда не отправляется.';
  });
}

// reduced motion: keep the production video on its poster frame
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('video[autoplay]').forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
}
