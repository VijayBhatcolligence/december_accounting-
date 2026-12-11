// Not a Tally screen: is the engine (with the P&C routes it carries) reachable, which book is ours, and did the engine
// refuse any field we sent (its field report, 9-Dec). Day Book and Trial Balance are the Tally screens now: both read the engine.
import { get } from '../api';
import { Panel, useLoad } from '../ui';

type Status = { configured: boolean; reachable?: boolean; url?: string; workspace?: string; problem?: string; reason?: string; books?: { book_id: string; name: string }[]; unknownFieldsWeSent?: { route: string; field: string; count: number }[] | string };

export function EngineScreen() {
  const status = useLoad(() => get<Status>('/api/engine/status'), []);
  const company = useLoad(() => get<{ name: string; bookId: string } | null>('/api/company'), []);
  const s = status.data;
  const unknown = s?.unknownFieldsWeSent;
  return (
    <Panel title="Accounting Engine" sub="Not a Tally screen · our app keeps no data: every screen reads and writes here">
      {!s ? <p className="muted">Asking the engine…</p>
        : !s.configured ? <p className="problem">The engine is not set up: start our server with ENGINE_URL (for example http://localhost:8000), or ENGINE_STANDIN=on for the test double. {s.reason}</p>
        : !s.reachable ? <p className="problem">The engine at {s.url} does not answer: {s.reason}</p>
        : (
          <>
            <p>Engine {s.url} · workspace <b>{s.workspace}</b> · our company <b>{company.data?.name ?? '…'}</b> (P&amp;C) · book <b>{s.books?.find((b) => b.book_id === company.data?.bookId)?.name ?? '…'}</b></p>
            <h2 className="side-title">Fields the engine refused from us (its field report)</h2>
            {typeof unknown === 'string' ? <p className="muted">{unknown}</p>
              : unknown?.length ? <table className="list"><tbody>{unknown.map((u) => <tr key={u.route + u.field}><td>{u.route}</td><td>{u.field}</td><td className="num">{u.count}</td></tr>)}</tbody></table>
              : <p className="muted">None: everything we send is a field the engine knows, or sits in details.</p>}
          </>
        )}
    </Panel>
  );
}
