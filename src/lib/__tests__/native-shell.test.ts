import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { OfflinePlan } from '@/lib/native';

const html = readFileSync('native-shell/index.html', 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)![1];

async function openShell(saved: (OfflinePlan & { url: string }) | null) {
  const get = vi.fn(async () => ({ value: saved && JSON.stringify(saved) }));
  vi.stubGlobal('Capacitor', { Plugins: { Preferences: { get } } });
  document.documentElement.innerHTML = html;
  new Function(script)();
  await get.mock.results[0].value;
  await Promise.resolve();
}

describe('offline screen of the iPhone app', () => {
  it('renders the saved plan as text, never as markup', async () => {
    await openShell({
      lang: 'pl',
      heading: 'Twój plan',
      notice: 'Brak internetu',
      retry: 'Spróbuj ponownie',
      url: 'https://fgst.zieloneslaskie.pl/pl/plan',
      sections: [
        { title: 'Dziś', items: [{ title: '<img src=x>', detail: '5 minut', note: 'Powoli' }] },
      ],
    });
    expect(document.documentElement.lang).toBe('pl');
    expect(document.querySelector('article h3')?.textContent).toBe('<img src=x>');
    expect(document.querySelector('img')).toBeNull();
    expect(document.getElementById('retry')?.textContent).toBe('Spróbuj ponownie');
  });

  it('still explains the problem when no plan was saved', async () => {
    await openShell(null);
    expect(document.getElementById('notice')?.textContent).toContain('No internet connection');
    expect(document.querySelector('article')).toBeNull();
  });
});
