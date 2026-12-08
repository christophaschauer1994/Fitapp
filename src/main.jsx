import { render } from 'preact';
import { App } from './app';
import { init } from './store';
import './styles.css';

init().catch((e) => { document.body.innerHTML = `<pre style="color:#fff;padding:20px">Fehler beim Laden: ${e.message}</pre>`; });
render(<App />, document.getElementById('app'));

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

if (import.meta.env.DEV) {
  window.__seed = () => import('./dev/seed').then((m) => m.seed());
}
