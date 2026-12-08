import { ready, active } from './store';
import { route, navigate, ActionSheetHost, ToastHost, useNow } from './components/ui';
import { Icon } from './components/Icon';
import { RestTimer } from './components/RestTimer';
import { Dashboard } from './screens/Dashboard';
import { Train } from './screens/Train';
import { Workout } from './screens/Workout';
import { Summary } from './screens/Summary';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { Share } from './screens/Share';
import { Nutrition } from './screens/Nutrition';
import { clock } from './lib/format';

const TABS = [
  ['/', 'home', 'Übersicht'],
  ['/train', 'dumbbell', 'Training'],
  ['/food', 'food', 'Ernährung'],
  ['/history', 'history', 'Verlauf'],
  ['/settings', 'more', 'Mehr'],
];

function ActiveBanner() {
  const now = useNow(1000);
  const a = active.value;
  return (
    <button class="active-banner" onClick={() => navigate('/workout')}>
      <span class="pulse" /> <b>{a.editing ? 'Bearbeitung offen' : a.name}</b> {!a.editing && <span class="mono">{clock((now - a.startedAt) / 1000)}</span>}
      <span class="grow" /> Fortsetzen <Icon name="up" size={16} />
    </button>
  );
}

export function App() {
  if (!ready.value) return <div class="splash">Fit</div>;
  const [path, query = ''] = route.value.split('?');
  const parts = path.split('/').filter(Boolean);
  let screen, tabs = true;
  switch (parts[0]) {
    case undefined: screen = <Dashboard />; break;
    case 'train': screen = <Train />; break;
    case 'workout': screen = <Workout />; tabs = false; break;
    case 'summary': screen = <Summary id={parts[1]} isNew={query.includes('new=1')} />; break;
    case 'share': screen = <Share id={parts[1]} />; tabs = false; break;
    case 'food': screen = <Nutrition />; break;
    case 'history': screen = <History />; break;
    case 'settings': screen = <Settings />; break;
    default: screen = <Dashboard />;
  }
  const cur = '/' + (parts[0] || '');
  return (
    <>
      <main class={tabs ? 'with-tabs' : ''}>{screen}</main>
      {active.value && tabs && <ActiveBanner />}
      <RestTimer />
      {tabs && (
        <nav class="tabbar">
          {TABS.map(([p, icon, label]) => (
            <button class={cur === p ? 'on' : ''} onClick={() => navigate(p)}><Icon name={icon} /><span>{label}</span></button>
          ))}
        </nav>
      )}
      <ActionSheetHost />
      <ToastHost />
    </>
  );
}
