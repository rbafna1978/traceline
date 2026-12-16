// Interim (Task 5): release picker + raw trace JSON. Task 6 replaces this with the real UI.
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke } from '@forge/bridge';

function App() {
  const [versions, setVersions] = useState([]);
  const [out, setOut] = useState('');
  useEffect(() => { invoke('listVersions').then((v) => { setVersions(v); if (v[0]) load(v[0].id); }).catch((e) => setOut('Error: ' + e.message)); }, []);
  const load = async (versionId) => {
    setOut('Loading...');
    const t0 = Date.now();
    try { const r = await invoke('getReleaseTrace', { versionId }); setOut(`ms=${Date.now() - t0}\n` + JSON.stringify(r, null, 2)); }
    catch (e) { setOut('Error: ' + e.message); }
  };
  return (
    <div style={{ padding: 16 }}>
      <select id="version" onChange={(e) => load(e.target.value)} defaultValue="">
        <option value="" disabled>Pick a release</option>
        {versions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
      <pre id="out" style={{ whiteSpace: 'pre-wrap' }}>{out}</pre>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
