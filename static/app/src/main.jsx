// SPIKE (Task 0): enter an issue key, see raw Teamwork Graph results.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke } from '@forge/bridge';

function App() {
  const [key, setKey] = useState('');
  const [out, setOut] = useState(null);
  const run = async () => {
    setOut('Loading...');
    try { setOut(JSON.stringify(await invoke('spikeTwg', { issueKey: key.trim() }), null, 2)); }
    catch (e) { setOut('Error: ' + e.message); }
  };
  return (
    <div style={{ padding: 16 }}>
      <input id="issueKey" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Issue key, e.g. KAN-1" />
      <button id="run" onClick={run}>Run TWG spike</button>
      <pre id="out" style={{ whiteSpace: 'pre-wrap' }}>{out}</pre>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
