/* Sign-up form: the audience switches the texts, and the form is posted without leaving the page. */
declare global {
  interface Window { turnstile?: { reset(): void } }
}

const section = document.querySelector<HTMLElement>('.signup');
const form = section?.querySelector<HTMLFormElement>('.form');

if (section && form) {
  const done = section.querySelector<HTMLElement>('.signup__done')!;
  const error = form.querySelector<HTMLElement>('.form__error')!;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const company = form.querySelector<HTMLInputElement>('input[name="company"]')!;
  const messages = JSON.parse(form.dataset.errors ?? '{}') as Record<string, string>;
  const label = button.textContent ?? '';

  const setAudience = (value: string): void => {
    section.dataset.audience = value;
    company.required = value === 'company';
  };

  // switching on the form itself fades the old texts out, then fades the new ones in while the height follows
  const body = form.querySelector<HTMLElement>('.form__body')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let fade: Animation | undefined;
  const fadeToAudience = (value: string): void => {
    fade?.cancel();
    body.style.overflow = '';
    if (reducedMotion.matches || value === section.dataset.audience) {
      setAudience(value);
      return;
    }
    fade = body.animate({ opacity: [1, 0] }, { duration: 140, easing: 'ease-in', fill: 'forwards' });
    fade.onfinish = () => {
      const from = body.offsetHeight;
      setAudience(value);
      fade?.cancel();
      const to = body.offsetHeight;
      body.style.overflow = 'clip';
      fade = body.animate(
        { opacity: [0, 1], height: [`${from}px`, `${to}px`] },
        { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' }
      );
      fade.onfinish = () => { body.style.overflow = ''; };
    };
  };
  form.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (input.name === 'audience') fadeToAudience(input.value);
  });

  // the hero buttons pick the audience before scrolling to the form
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-pick]')) {
    link.addEventListener('click', () => {
      const radio = form.querySelector<HTMLInputElement>(`input[name="audience"][value="${link.dataset.pick}"]`);
      if (!radio) return;
      radio.checked = true;
      setAudience(radio.value);
    });
  }
  // the browser may restore the choice when going back
  setAudience(new FormData(form).get('audience')?.toString() ?? 'people');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    error.hidden = true;
    button.disabled = true;
    button.textContent = button.dataset.sending ?? label;
    let code = 'failed';
    try {
      const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
      const result = (await response.json()) as { ok: boolean; error?: string };
      if (result.ok) {
        form.hidden = true;
        done.hidden = false;
        done.focus();
        return;
      }
      code = result.error ?? code;
    } catch {
      // network or server failure: keep the generic message
    }
    error.textContent = messages[code] ?? messages.failed ?? '';
    error.hidden = false;
    button.disabled = false;
    button.textContent = label;
    window.turnstile?.reset();
  });
}

export {};
