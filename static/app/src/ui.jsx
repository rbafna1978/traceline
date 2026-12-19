// Small shared building blocks styled with Atlassian design tokens (see styles.css).
import React from 'react';
import { router } from '@forge/bridge';

// Plain-language names for each gap rule, used as group headings.
export const RULES = {
  G1: { title: 'Requirements without a test', why: 'Every requirement needs at least one test that verifies it.' },
  G2: { title: 'Tests that haven’t passed', why: 'A requirement only counts as verified when all its tests are done.' },
  G3: { title: 'Risks without a mitigation', why: 'Each risk in the release must link to the requirement that controls it.' },
  G4: { title: 'Requirements without a design document', why: 'Link a Confluence page that describes how the requirement is met.' },
  G5: { title: 'Changes not traced to a requirement', why: 'Work in the release should exist for a reason someone can point to.' },
  G6: { title: 'Requirements not done', why: 'The requirement itself is still open.' },
  G7: { title: 'Merged code without a requirement', why: 'A pull request shipped work that no requirement asked for.' },
};

/** Opens a Jira or Confluence URL in the host page (Custom UI runs in an iframe). */
export function ItemLink({ item, compact = false }) {
  return (
    <a
      className="item-link"
      href={item.url}
      title={item.title}
      onClick={(e) => {
        e.preventDefault();
        router.navigate(item.url);
      }}
    >
      {item.key ?? item.title}
      {item.key && !compact && <span className="item-title">{item.title}</span>}
    </a>
  );
}

const ICONS = {
  success: <path d="M6.5 11.3 3.2 8l1.1-1.1 2.2 2.2 5.2-5.2 1.1 1.1z" />,
  danger: <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13m.8 9.7H7.2V9.6h1.6zm0-3.2H7.2V4.8h1.6z" />,
  warning: <path d="M8 1.6 15 14H1zm.8 10H7.2V10h1.6zm0-2.6H7.2V6.2h1.6z" />,
  neutral: <circle cx="8" cy="8" r="3" />,
};

/** Status lozenge: icon + text, never color alone. */
export function Status({ tone, children }) {
  return (
    <span className={`lozenge lozenge-${tone}`}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="currentColor">
        {ICONS[tone]}
      </svg>
      {children}
    </span>
  );
}

export function SectionMessage({ tone = 'information', title, children, action }) {
  return (
    <div className={`section-message sm-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading release evidence">
      <div className="skeleton skeleton-hero" />
      <div className="skeleton skeleton-row" />
      <div className="skeleton skeleton-row" />
      <div className="skeleton skeleton-row" />
    </div>
  );
}
