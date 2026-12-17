// Keep preview inquiries out of the live intake. Never change production handling.
if (!['styerteam.com','www.styerteam.com'].includes(location.hostname)) {
  document.querySelectorAll('.sp-form form').forEach(form=>{
    const submit = form.querySelector('button[type="submit"]');
    if (submit) {
      submit.disabled = true;
      submit.textContent = 'Preview only · Sending disabled';
    }
    form.addEventListener('submit', event=>{
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  });
}
