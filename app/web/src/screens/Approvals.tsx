import { get, inr, post, showDate, type UserCode } from '../api';
import { Done, Panel, Problem, useLoad, useSave } from '../ui';

/** Ours, not Tally's: what the maker saved waits here for the checker (maker-checker on masters and vouchers). */
export function Approvals({ user }: { user: UserCode }) {
  const customers = useLoad(() => get<{ request_id: string; account_name: string; gstin: string | null; credit_days: number; submitted_at: string }[]>('/api/customers/requests?stage=submitted'));
  const vouchers = useLoad(() => get<{ id: string; ref: string; invoice_no: string; document_type: string; date: string; party: string; total: number }[]>('/api/sales-vouchers?stage=submitted'));
  const others = useLoad(() => get<{ id: string; no: string; typeName: string; date: string; party: string | null; amount: number }[]>('/api/vouchers?stage=submitted'));
  const s = useSave();
  const act = (url: string, done: string, reload: () => void, body: unknown = {}) => s.save(() => post(url, body), () => done).then((r) => r && reload());
  const reject = (url: string, reload: () => void) => {
    const reason = window.prompt('Why is it sent back?');
    if (reason) act(url, 'Sent back.', reload, { reason });
  };
  const checker = user === 'am';
  return (
    <Panel title="Approvals" sub={checker ? 'Accounts Manager: approve or send back' : 'Waiting for the Accounts Manager (switch at the top to decide)'}>
      <h2 className="side-title">New party ledgers</h2>
      <table className="list list--queue">
        <tbody>
          {customers.data?.map((r) => (
            <tr key={r.request_id}>
              <td>{r.account_name}</td><td className="muted">{r.gstin ?? 'unregistered'} · {r.credit_days} days</td>
              <td className="num">
                {checker && <>
                  <button className="btn btn--primary" onClick={() => act(`/api/customers/requests/${r.request_id}/approve`, `${r.account_name} approved: it is now a ledger under Sundry Debtors.`, customers.reload)}>Approve</button>{' '}
                  <button className="btn" onClick={() => reject(`/api/customers/requests/${r.request_id}/reject`, customers.reload)}>Send back</button>
                </>}
              </td>
            </tr>
          ))}
          {!customers.data?.length && <tr><td className="muted empty" colSpan={3}>Nothing waiting</td></tr>}
        </tbody>
      </table>
      <h2 className="side-title">Sales vouchers and debit notes</h2>
      <table className="list list--queue">
        <tbody>
          {vouchers.data?.map((v) => (
            <tr key={v.id}>
              <td>{v.document_type === 'debit_note' ? 'Debit Note ' : ''}{v.invoice_no}</td><td>{showDate(v.date)}</td><td>{v.party}</td><td className="num">{inr(Number(v.total))}</td>
              <td className="num">
                {checker && <>
                  <button className="btn btn--primary" onClick={() => act(`/api/sales-vouchers/${v.id}/approve`, `${v.invoice_no} approved and posted to the books.`, vouchers.reload)}>Approve</button>{' '}
                  <button className="btn" onClick={() => reject(`/api/sales-vouchers/${v.id}/reject`, vouchers.reload)}>Reject</button>
                </>}
              </td>
            </tr>
          ))}
          {!vouchers.data?.length && <tr><td className="muted empty" colSpan={5}>Nothing waiting</td></tr>}
        </tbody>
      </table>
      <h2 className="side-title">Receipts, journals and credit notes</h2>
      <table className="list list--queue">
        <tbody>
          {others.data?.map((v) => (
            <tr key={v.id}>
              <td>{v.typeName} {v.no}</td><td>{showDate(v.date)}</td><td>{v.party ?? ''}</td><td className="num">{inr(Number(v.amount))}</td>
              <td className="num">
                {checker && <>
                  <button className="btn btn--primary" onClick={() => act(`/api/vouchers/${v.id}/approve`, `${v.typeName} ${v.no} approved and posted to the books.`, others.reload)}>Approve</button>{' '}
                  <button className="btn" onClick={() => reject(`/api/vouchers/${v.id}/reject`, others.reload)}>Reject</button>
                </>}
              </td>
            </tr>
          ))}
          {!others.data?.length && <tr><td className="muted empty" colSpan={5}>Nothing waiting</td></tr>}
        </tbody>
      </table>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
