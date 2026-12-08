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

document.querySelectorAll('form.form').forEach((form) => {
  const note = form.querySelector('.form__note');
  const file = form.querySelector('input[type="file"]');
  const fileName = form.querySelector('.file__name');
  const fileLabel = fileName?.textContent;
  form.addEventListener('input', (e) => { // after the first submit, the error mark follows the field live
    if (e.target.matches('[required][aria-invalid]')) e.target.setAttribute('aria-invalid', String(!e.target.value.trim()));
  });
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
});

// request popup: the header/hero buttons open it; without JS they still jump to #zayavka
const req = document.getElementById('req');
if (req?.showModal) {
  document.querySelectorAll('[data-req]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    req.showModal();
  }));
  req.querySelector('[data-close]').addEventListener('click', () => req.close());
  req.addEventListener('click', (e) => { // backdrop: click outside the dialog box
    const r = req.getBoundingClientRect();
    if (e.target === req && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) req.close();
  });
}

// reduced motion: keep the production video on its poster frame
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('video[autoplay]').forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
}
