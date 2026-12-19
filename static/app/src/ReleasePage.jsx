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
function PublishBar({ versionId, disabled, spaces, spaceKey, setSpaceKey }) {
  const [state, setState] = useState({ busy: false, result: null, error: null });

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

const SAMPLE_VERSION = 'GlucoFlow 2.3';

/**
 * Creates or removes the fictional GlucoFlow 2.3 demo release. Both are real writes to the project,
 * so each asks for an inline confirmation first (window.confirm is blocked in the Forge iframe).
 */
function SampleBar({ versions, versionId, spaceKey, spaceName, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState({ busy: false, error: null, done: null });
  const hasSample = versions.some((v) => v.name === SAMPLE_VERSION);
  const viewingSample = versions.find((v) => v.id === versionId)?.name === SAMPLE_VERSION;
  if (hasSample && !viewingSample) return null;

  const run = async () => {
    setConfirming(false);
    setState({ busy: true, error: null, done: null });
    try {
      if (hasSample) {
        const { deleted } = await invoke('removeSample');
        setState({ busy: false, error: null, done: `Removed ${deleted} sample work items, the release and its design pages.` });
        onChanged(null);
      } else {
        const { versionId: id, notDone } = await invoke('createSample', { spaceKey });
        // Some workflows refuse a plain move to Done; the sample still works, a few extra gaps show.
        const note = notDone ? `${notDone} sample work items couldn’t be moved to Done by this project’s workflow, so a few extra gaps show.` : null;
        setState({ busy: false, error: null, done: note });
        onChanged(id);
      }
    } catch (e) {
      setState({ busy: false, error: e.message, done: null });
    }
  };

  const what = hasSample
    ? 'This permanently deletes every work item labeled traceline-sample in this project, the GlucoFlow 2.3 release and the three sample design pages.'
    : `This adds 31 fictional work items labeled traceline-sample and a GlucoFlow 2.3 release to this project, and three design pages to the ${spaceName ?? spaceKey} Confluence space.`;

  return (
    <section className="sample" aria-label="Sample release">
      {!confirming && !state.busy && (
        <p className="subtle">
          {hasSample ? 'You’re viewing the GlucoFlow sample. ' : 'Want to see every kind of gap? '}
          <button type="button" className="link-btn" onClick={() => setConfirming(true)} disabled={!hasSample && !spaceKey}>
            {hasSample ? 'Remove sample data' : 'Try the GlucoFlow sample release'}
          </button>
          {!hasSample && !spaceKey && <span> (needs access to a Confluence space for its design pages)</span>}
        </p>
      )}
      {confirming && (
        <SectionMessage
          tone={hasSample ? 'warning' : 'information'}
          title={hasSample ? 'Remove the sample data?' : 'Create the sample release?'}
          action={
            <div className="toolbar">
              <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={run}>{hasSample ? 'Remove' : 'Create sample'}</button>
            </div>
          }
        >
          {what}
        </SectionMessage>
      )}
      {state.busy && <p className="subtle" role="status">{hasSample ? 'Removing the sample…' : 'Creating the sample. This takes about 20 seconds…'}</p>}
      {state.done && <SectionMessage tone="success" title="Sample removed">{state.done}</SectionMessage>}
      {state.error && <SectionMessage tone="danger" title="Something went wrong with the sample">{state.error}</SectionMessage>}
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
  const [spaces, setSpaces] = useState(null);
  const [spaceKey, setSpaceKey] = useState('');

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

  /** Loads the release list and selects `selectId`, or the first release. */
  const loadVersions = useCallback(
    (selectId) =>
      invoke('listVersions')
        .then((v) => {
          setVersions(v);
          const pick = v.find((x) => x.id === selectId) ?? v[0];
          setVersionId(pick?.id ?? '');
          setTrace(null);
          if (pick) loadTrace(pick.id);
        })
        .catch((e) => setError(e.message)),
    [loadTrace],
  );

  useEffect(() => {
    loadVersions();
    Promise.all([invoke('listSpaces'), invoke('getConfig')])
      .then(([list, config]) => {
        setSpaces(list);
        setSpaceKey(list.some((x) => x.key === config.spaceKey) ? config.spaceKey : list[0]?.key ?? '');
      })
      .catch(() => setSpaces([])); // Confluence unavailable: publishing and the sample are disabled, tracing still works
  }, [loadVersions]);

  if (versions === null && !error) return <Skeleton />;

  if (versions?.length === 0) {
    return (
      <main className="page">
        <SectionMessage tone="information" title="This project has no releases yet">
          Traceline checks one release at a time. Create a release in Jira and set it as the fix version on your work items, or try the sample.
        </SectionMessage>
        <SampleBar versions={versions} versionId="" spaceKey={spaceKey} spaceName={spaces?.find((x) => x.key === spaceKey)?.name} onChanged={loadVersions} />
      </main>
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
      {trace && <PublishBar versionId={versionId} disabled={loading} spaces={spaces} spaceKey={spaceKey} setSpaceKey={setSpaceKey} />}
      {versions && <SampleBar versions={versions} versionId={versionId} spaceKey={spaceKey} spaceName={spaces?.find((x) => x.key === spaceKey)?.name} onChanged={loadVersions} />}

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
          {!trace.prsAvailable && <p className="subtle">Pull request data isn’t available yet, so the merged-code check (G7) was skipped.</p>}
          {trace.designsUnknown > 0 && <p className="subtle">Design links couldn’t be read for {trace.designsUnknown} requirements, so they weren’t checked for G4. Reload to try again.</p>}
          {trace.unavailableKeys?.length > 0 && (
            <p className="subtle">{trace.unavailableKeys.length} linked work items weren’t visible to you and were left out.</p>
          )}
        </div>
      )}
    </main>
  );
}

export { ItemLink };
