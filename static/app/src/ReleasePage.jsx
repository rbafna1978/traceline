// Project page: pick a release, see its readiness, the matrix and every gap.
import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import { Matrix } from './Matrix.jsx';
import { ItemLink, RULES, SectionMessage, Skeleton, Status } from './ui.jsx';

function Summary({ trace }) {
  const { score, ready, counts, version } = trace;
  return (
    <section className="summary" aria-label={`Readiness for ${version.name}`}>
      <div className="hero">
        <span className="metric">{score === null ? '–' : `${score}%`}</span>
        <span className="metric-label">of requirements traced</span>
        <div
          className="progress"
          role="progressbar"
          aria-label="Requirements traced"
          aria-valuenow={score ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-fill" style={{ width: `${score ?? 0}%` }} />
        </div>
        {ready ? <Status tone="success">Ready to release</Status> : <Status tone="danger">Not ready to release</Status>}
      </div>
      <dl className="tiles">
        <div className="tile">
          <dt>Blockers</dt>
          <dd>{counts.blockers}</dd>
        </div>
        <div className="tile">
          <dt>Warnings</dt>
          <dd>{counts.warnings}</dd>
        </div>
        <div className="tile">
          <dt>Requirements</dt>
          <dd>{counts.requirements}</dd>
        </div>
      </dl>
    </section>
  );
}

const GAP_CAP = 5;

function GapGroup({ rule, list }) {
  const [open, setOpen] = useState(false);
  const shown = open ? list : list.slice(0, GAP_CAP);
  return (
    <section className="gap-group">
      <h3>
        {list[0].severity === 'blocker' ? <Status tone="danger">Blocker</Status> : <Status tone="warning">Warning</Status>}
        {RULES[rule].title} <span className="count">({list.length})</span>
      </h3>
      <p className="why">{RULES[rule].why}</p>
      <ul>
        {shown.map((g) => (
          <li key={g.rule + g.issueKey}>
            <ItemLink compact item={{ key: g.issueKey, url: g.url, title: g.message }} />
            <span className="gap-msg"> {g.message.replace(/^(Risk )?\S+ /, '')}</span>
          </li>
        ))}
      </ul>
      {list.length > GAP_CAP && (
        <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show less' : `Show all ${list.length}`}
        </button>
      )}
    </section>
  );
}

function GapList({ gaps }) {
  if (gaps.length === 0) {
    return <SectionMessage tone="success" title="No gaps found">Every requirement in this release is fully traced.</SectionMessage>;
  }
  const byRule = Object.keys(RULES).map((rule) => [rule, gaps.filter((g) => g.rule === rule)]).filter(([, list]) => list.length);
  return (
    <div className="gap-groups">
      {byRule.map(([rule, list]) => (
        <GapGroup key={rule} rule={rule} list={list} />
      ))}
    </div>
  );
}

/** Space picker + publish button. Remembers the last space per project (saved server-side on publish). */
function PublishBar({ versionId, disabled }) {
  const [spaces, setSpaces] = useState(null);
  const [spaceKey, setSpaceKey] = useState('');
  const [state, setState] = useState({ busy: false, result: null, error: null });

  useEffect(() => {
    Promise.all([invoke('listSpaces'), invoke('getConfig')])
      .then(([list, config]) => {
        setSpaces(list);
        setSpaceKey(list.some((s) => s.key === config.spaceKey) ? config.spaceKey : list[0]?.key ?? '');
      })
      .catch((e) => setState((st) => ({ ...st, error: e.message })));
  }, []);

  const publish = async () => {
    setState({ busy: true, result: null, error: null });
    try {
      setState({ busy: false, result: await invoke('publishEvidence', { versionId, spaceKey }), error: null });
    } catch (e) {
      setState({ busy: false, result: null, error: e.message });
    }
  };

  return (
    <section className="publish" aria-label="Publish evidence to Confluence">
      <div className="toolbar">
        <label htmlFor="space">Confluence space</label>
        <select id="space" value={spaceKey} onChange={(e) => setSpaceKey(e.target.value)} disabled={!spaces?.length}>
          {spaces?.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" onClick={publish} disabled={disabled || state.busy || !spaceKey}>
          {state.busy ? 'Publishing…' : 'Publish evidence'}
        </button>
      </div>
      {spaces?.length === 0 && <p className="subtle">You don’t have access to any Confluence spaces, so evidence can’t be published.</p>}
      {state.result && (
        <SectionMessage tone="success" title="Evidence published">
          <ItemLink item={{ title: state.result.title, url: state.result.url }} />
        </SectionMessage>
      )}
      {state.error && <SectionMessage tone="danger" title="We couldn’t publish the evidence">{state.error}</SectionMessage>}
    </section>
  );
}

export function ReleasePage() {
  const [versions, setVersions] = useState(null);
  const [versionId, setVersionId] = useState('');
  const [trace, setTrace] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [onlyGaps, setOnlyGaps] = useState(false);

  const loadTrace = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setTrace(await invoke('getReleaseTrace', { versionId: id }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    invoke('listVersions')
      .then((v) => {
        setVersions(v);
        if (v[0]) {
          setVersionId(v[0].id);
          loadTrace(v[0].id);
        }
      })
      .catch((e) => setError(e.message));
  }, [loadTrace]);

  if (versions === null && !error) return <Skeleton />;

  if (versions?.length === 0) {
    return (
      <SectionMessage tone="information" title="This project has no releases yet">
        Traceline checks one release at a time. Create a release in Jira and set it as the fix version on your work items.
      </SectionMessage>
    );
  }

  const rows = trace ? (onlyGaps ? trace.rows.filter((r) => r.gapRules.length) : trace.rows) : [];

  return (
    <main className="page">
      <header className="toolbar">
        <label htmlFor="release">Release</label>
        <select
          id="release"
          value={versionId}
          onChange={(e) => {
            setVersionId(e.target.value);
            loadTrace(e.target.value);
          }}
        >
          {versions?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
              {v.released ? ' (released)' : ''}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={() => loadTrace(versionId)} disabled={loading}>
          {loading ? 'Checking…' : 'Check again'}
        </button>
        {trace && !loading && <span className="subtle">Checked {new Date(trace.generatedAt).toLocaleTimeString()}</span>}
      </header>
      {trace && <PublishBar versionId={versionId} disabled={loading} />}

      {error && (
        <SectionMessage
          tone="danger"
          title="We couldn’t check this release"
          action={<button type="button" className="btn" onClick={() => loadTrace(versionId)}>Try again</button>}
        >
          {error}
        </SectionMessage>
      )}

      {loading && !trace && <Skeleton />}

      {trace && (
        <div className={loading ? 'stale' : ''}>
          {trace.counts.requirements === 0 ? (
            <SectionMessage tone="information" title="No requirements in this release">
              Traceline treats Requirement issues as requirements, or Stories when the project has no Requirement type. You can also add the
              label trace-requirement, trace-risk or trace-test to any work item.
            </SectionMessage>
          ) : (
            <>
              <Summary trace={trace} />
              <h2>Gaps to fix</h2>
              <GapList gaps={trace.gaps} />
              <div className="matrix-head">
                <h2>Traceability matrix</h2>
                <label className="toggle">
                  <input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} /> Show only requirements with gaps
                </label>
              </div>
              <Matrix rows={rows} />
            </>
          )}
          {!trace.prsAvailable && <p className="subtle">Pull request data isn’t available on this site, so the merged-code check was skipped.</p>}
          {trace.unavailableKeys?.length > 0 && (
            <p className="subtle">{trace.unavailableKeys.length} linked work items weren’t visible to you and were left out.</p>
          )}
        </div>
      )}
    </main>
  );
}

export { ItemLink };
