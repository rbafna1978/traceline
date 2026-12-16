// Issue panel: this work item's role, its release, its links and its own gaps.
import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import { RULES, SectionMessage, Skeleton, Status } from './ui.jsx';
import { Cell } from './Matrix.jsx';

const ROLE_NAMES = { requirement: 'Requirement', risk: 'Risk', test: 'Test', change: 'Change', grouping: 'Grouping' };

function Group({ label, items }) {
  if (!items?.length) return null;
  return (
    <div className="panel-group">
      <h4>{label}</h4>
      <Cell items={items} />
    </div>
  );
}

export function IssuePanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getIssueTrace').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <SectionMessage tone="danger" title="We couldn’t load the trace">{error}</SectionMessage>;
  if (!data) return <Skeleton />;

  if (!data.version) {
    return (
      <div className="panel">
        <Status tone="neutral">{ROLE_NAMES[data.role]}</Status>
        <p className="subtle">Add this work item to a release (fix version) to see its traceability.</p>
      </div>
    );
  }

  const row = data.row;
  return (
    <div className="panel">
      <p>
        <Status tone="neutral">{ROLE_NAMES[data.role]}</Status> in <strong>{data.version.name}</strong>
        {data.score !== null && <span className="subtle"> · release {data.score}% traced</span>}
      </p>
      {data.gaps.length === 0 ? (
        <Status tone="success">No gaps for this work item</Status>
      ) : (
        <ul className="panel-gaps">
          {data.gaps.map((g) => (
            <li key={g.rule}>
              <Status tone={g.severity === 'blocker' ? 'danger' : 'warning'}>{g.severity === 'blocker' ? 'Blocker' : 'Warning'}</Status>{' '}
              {RULES[g.rule].title}
            </li>
          ))}
        </ul>
      )}
      {row && (
        <>
          <Group label="Requirement" items={[row.requirement].filter((r) => r.key !== data.issueKey)} />
          <Group label="Risks" items={row.risks} />
          <Group label="Design documents" items={row.designs} />
          <Group label="Tests" items={row.tests} />
          <Group label="Changes" items={row.changes} />
        </>
      )}
    </div>
  );
}
