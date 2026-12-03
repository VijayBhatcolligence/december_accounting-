import { get } from '../api';
import { Panel, Problem, useLoad } from '../ui';

/** The setup chain read from the database (01_framework/events_and_setup.md): what exists because a user created it. */
export function SetupChain() {
  const s = useLoad(() => get<{ items: { id: string; name: string; ready: boolean }[]; ready: number; total: number }>('/api/setup-status'));
  return (
    <Panel title="Setup chain" sub={s.data ? `${s.data.ready} of ${s.data.total} ready, created through screens` : ''}>
      <table className="list">
        <tbody>
          {s.data?.items.map((i) => (
            <tr key={i.id}><td className="code">{i.id}</td><td>{i.name}</td><td className={i.ready ? 'ok' : 'muted'}><span className="chip">{i.ready ? 'Ready' : 'Not yet'}</span></td></tr>
          ))}
        </tbody>
      </table>
      <Problem error={s.error} />
    </Panel>
  );
}
