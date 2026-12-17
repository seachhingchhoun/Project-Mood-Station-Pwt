import type { DetailSection } from '../../pages/managementShiftDetailData';

/** Section "Report …": header + baris + kotak total. `out` = baris dengan pil oranye (barang keluar). */
export function ReportDetailSection({ data, out }: { data: DetailSection; out?: boolean }) {
  return <section className="st-glass st-dr">
    <div className="st-dr-head">
      <div><h2>{data.title}</h2><p>{data.subtitle}</p></div>
      <span className="st-dr-badge">{data.badge}</span>
    </div>
    <div className="st-dr-rows">
      {data.rows.map(r => <div key={r.name} className="st-dr-row">
        <div className="st-dr-name"><strong>{r.name}</strong><span>{r.sub}</span></div>
        {out ? <span className="st-dr-out">{r.right}</span> : <b>{r.right}</b>}
      </div>)}
    </div>
    <div className="st-dr-total"><span>{data.totalLabel}</span><b>{data.totalValue}</b></div>
  </section>;
}
