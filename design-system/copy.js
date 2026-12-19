document.querySelectorAll('.code-copy').forEach((button) => {
  button.addEventListener('click', async () => {
    const block = button.closest('.code-block');
    const code = block ? block.querySelector('pre') : null;
    if (!code) return;
    const text = code.innerText;
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        ok = await Promise.race([
          navigator.clipboard.writeText(text).then(() => true),
          new Promise((resolve) => window.setTimeout(() => resolve(false), 400)),
        ]);
      } catch (error) {
        ok = false;
      }
    }
    if (!ok) {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.left = '0';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch (error) {
        ok = false;
      }
      area.remove();
    }
    button.textContent = ok ? 'Copied' : 'Select and copy';
    if (ok) {
      window.setTimeout(() => { button.textContent = 'Copy'; }, 1500);
    }
  });
});
