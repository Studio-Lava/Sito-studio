(() => {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;
  const note = form.querySelector('output');
  const button = form.querySelector('button[type="submit"]');
  const message = form.elements.messaggio;
  const show = text => {
    note.hidden = false;
    note.textContent = text;
    note.scrollIntoView({block: 'nearest'});
  };
  if (new URLSearchParams(location.search).get('contatto') === '1') {
    document.getElementById('richiesta')?.scrollIntoView();
  }
  form.addEventListener('input', () => {
    message.setCustomValidity('');
    if (!button.disabled) {
      note.hidden = true;
      note.textContent = '';
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || form.elements.botcheck.checked) return;
    message.setCustomValidity(message.value.trim() ? '' : 'Descrivi brevemente la tua richiesta.');
    if (!form.reportValidity()) return;
    const body = new FormData(form);
    const fields = [form.elements.nome, form.elements.email, message];
    button.disabled = true;
    fields.forEach(field => { field.readOnly = true; });
    show('Invio in corso…');
    try {
      const result = await fetch(form.action, {
        method: 'POST', body, headers: {Accept: 'application/json'},
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        signal: globalThis.AbortSignal?.timeout?.(25000)
      });
      if (!result.ok || (await result.json()).success !== true) throw new Error();
      form.reset();
      show('Grazie, il messaggio è stato inviato allo Studio.');
    } catch {
      show('Invio non confermato. Puoi scriverci a amministrazione@studiolava.it o chiamare lo 011 405 1299.');
    } finally {
      button.disabled = false;
      fields.forEach(field => { field.readOnly = false; });
    }
  });
})();
