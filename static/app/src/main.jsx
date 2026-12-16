// One Custom UI bundle serves both modules; the module key decides which view renders.
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import { ReleasePage } from './ReleasePage.jsx';
import { IssuePanel } from './IssuePanel.jsx';
import './styles.css';

// Injects Atlassian design tokens (--ds-*) for the user's light or dark theme.
view.theme.enable();

function App() {
  const [moduleKey, setModuleKey] = useState(null);
  useEffect(() => {
    view.getContext().then((c) => setModuleKey(c.moduleKey));
  }, []);
  if (!moduleKey) return null;
  return moduleKey === 'traceline-issue-panel' ? <IssuePanel /> : <ReleasePage />;
}

createRoot(document.getElementById('root')).render(<App />);
