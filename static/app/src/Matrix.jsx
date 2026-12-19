// Traceability matrix: one row per requirement, one column per artifact type.
import React, { useState } from 'react';
import { ItemLink, Status } from './ui.jsx';

const BLOCKERS = new Set(['G1', 'G2']);

const CAP = 3;

export function Cell({ items, missingLabel }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) {
    return missingLabel ? <span className="missing">✗ {missingLabel}</span> : <span className="none">None</span>;
  }
  return (
    <ul className="cell-list">
      {(open ? items : items.slice(0, CAP)).map((it) => (
        <li key={it.key ?? it.url}>
          <ItemLink item={it} />
          {'passed' in it && (it.passed ? <span className="pass">✓ Passed</span> : <span className="fail">✗ Not passed</span>)}
        </li>
      ))}
      {items.length > CAP && (
        <li>
          <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Show less' : `Show ${items.length - CAP} more`}
          </button>
        </li>
      )}
    </ul>
  );
}

function RowStatus({ gapRules }) {
  if (gapRules.some((g) => BLOCKERS.has(g))) return <Status tone="danger">Blocked</Status>;
  if (gapRules.length) return <Status tone="warning">Traced, {gapRules.length} warning{gapRules.length > 1 ? 's' : ''}</Status>;
  return <Status tone="success">Traced</Status>;
}

export function Matrix({ rows }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Traceability matrix, scrolls horizontally">
      <table className="matrix">
        <caption className="visually-hidden">Requirements with their risks, design documents, tests and changes</caption>
        <thead>
          <tr>
            <th scope="col">Requirement</th>
            <th scope="col">Status</th>
            <th scope="col">Risks</th>
            <th scope="col">Design</th>
            <th scope="col">Tests</th>
            <th scope="col">Changes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.requirement.key}>
              <th scope="row"><ItemLink item={r.requirement} /></th>
              <td><RowStatus gapRules={r.gapRules} /></td>
              <td><Cell items={r.risks} /></td>
              <td><Cell items={r.designs} missingLabel="No design" /></td>
              <td><Cell items={r.tests} missingLabel="No test" /></td>
              <td><Cell items={r.changes} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
