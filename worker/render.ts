/* Fills an e-mail template compiled from emails/*.mjml. */

/** Escapes text for HTML (element content and quoted attributes). */
const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Renders a template: {{#key}}...{{/key}} is kept only when key is set; {{key}} is inserted escaped.
 * @param template Compiled HTML.
 * @param vars Values.
 * @returns The finished HTML.
 */
export function render(template: string, vars: Record<string, string>): string {
  return template
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key: string, inner: string) => (vars[key] ? inner : ''))
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => escapeHtml(vars[key] ?? ''));
}
