(function () {
  const button = document.getElementById('langBtn');
  let arabic = false;

  function setLanguage() {
    document.documentElement.lang = arabic ? 'ar' : 'fr';
    document.documentElement.dir = arabic ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-fr][data-ar]').forEach(el => {
      el.textContent = arabic ? el.dataset.ar : el.dataset.fr;
    });

    if (button) button.textContent = arabic ? 'Français' : 'العربية';
  }

  if (button) {
    button.addEventListener('click', () => {
      arabic = !arabic;
      setLanguage();
    });
  }

  setLanguage();
})();
