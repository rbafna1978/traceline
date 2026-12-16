// Decides which traceability role each Jira issue plays: requirement, risk, test, change or grouping.

/**
 * Normalized Jira issue shared by the whole engine.
 * @typedef {Object} Issue
 * @property {string} [id]           numeric Jira issue id
 * @property {string} key
 * @property {string} summary
 * @property {string} type            issue type name, e.g. "Story"
 * @property {string} status
 * @property {'new'|'indeterminate'|'done'} statusCategory
 * @property {string[]} labels
 * @property {string[]} fixVersionIds
 * @property {string|null} parentKey
 * @property {{key: string, linkType: string}[]} links
 * @property {string} url
 * @property {true} [unavailable]     set when the user cannot see the issue
 */

/** @typedef {'requirement'|'risk'|'test'|'change'|'grouping'} Role */

// Labels let any project assign roles without admin setup. They win over the issue type.
const LABEL_ROLES = { 'trace-requirement': 'requirement', 'trace-risk': 'risk', 'trace-test': 'test' };

const TYPE_ROLES = {
  requirement: 'requirement',
  risk: 'risk',
  hazard: 'risk',
  test: 'test',
  'test case': 'test',
  verification: 'test',
};

/**
 * Builds a lowercase issue-type -> role map for a project.
 * If the project has a "Requirement" type, Story/Epic/Feature are changes.
 * Otherwise Story/Feature act as requirements and Epics only group work.
 * @param {string[]} projectIssueTypeNames
 * @param {Object<string, Role>} [override] issue type name -> role, from the project config
 * @returns {Object<string, Role>}
 */
export function detectRoleMap(projectIssueTypeNames, override = {}) {
  const names = projectIssueTypeNames.map((n) => n.toLowerCase());
  const hasRequirementType = names.includes('requirement');
  const map = { ...TYPE_ROLES };
  if (!hasRequirementType) {
    map.story = 'requirement';
    map.feature = 'requirement';
    map.epic = 'grouping';
  }
  for (const [type, role] of Object.entries(override)) map[type.toLowerCase()] = role;
  return map;
}

/**
 * @param {Pick<Issue, 'type'|'labels'>} issue
 * @param {Object<string, Role>} roleMap from detectRoleMap
 * @returns {Role}
 */
export function roleOf(issue, roleMap) {
  for (const label of issue.labels ?? []) {
    if (LABEL_ROLES[label]) return LABEL_ROLES[label];
  }
  return roleMap[(issue.type ?? '').toLowerCase()] ?? 'change';
}
