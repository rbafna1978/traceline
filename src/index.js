// Forge entry points: Custom UI resolvers and Rovo actions.
import Resolver from '@forge/resolver';
import * as service from './service.js';
import { createSample, removeSample } from './sample.js';

const resolver = new Resolver();

// The project always comes from Jira's own context, never from the browser, so a user cannot
// read or change another project's data by editing the request.
const projectKeyOf = (_payload, context) => context.extension?.project?.key;

resolver.define('listVersions', ({ payload, context }) => service.listVersions(projectKeyOf(payload, context)));

resolver.define('getReleaseTrace', ({ payload, context }) =>
  service.getReleaseTrace(projectKeyOf(payload, context), payload.versionId, context),
);

resolver.define('getIssueTrace', ({ payload, context }) =>
  service.getIssueTrace(payload?.issueKey ?? context.extension?.issue?.key, context),
);

resolver.define('getConfig', ({ payload, context }) => service.getConfig(projectKeyOf(payload, context)));

resolver.define('listSpaces', () => service.listSpaces());

resolver.define('publishEvidence', ({ payload, context }) =>
  service.publishEvidence(projectKeyOf(payload, context), payload.versionId, payload.spaceKey, context),
);

resolver.define('createSample', ({ payload, context }) => createSample(projectKeyOf(payload, context), payload.spaceKey));

resolver.define('removeSample', ({ payload, context }) => removeSample(projectKeyOf(payload, context)));

export const handler = resolver.getDefinitions();

// Rovo actions (also exposed as MCP tools).
export { getReleaseTrace, findReleaseGaps, getIssueTrace, publishReleaseEvidence } from './actions.js';
