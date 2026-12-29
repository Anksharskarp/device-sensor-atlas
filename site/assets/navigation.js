const menu = document.getElementById('menu');
menu.hidden = false;
menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});
function dismiss(event) {
  if (!menu.closest('header').contains(event.target)) menu.setAttribute('aria-expanded', 'false');
}
document.addEventListener('focusin', dismiss);
document.addEventListener('pointerdown', dismiss);
