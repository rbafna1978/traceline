// Forge entry points: Custom UI resolvers and Rovo actions.
import Resolver from '@forge/resolver';
import * as service from './service.js';
import { createSample, removeSample } from './sample.js';

const resolver = new Resolver();

// The project page and issue panel pass their own project/issue through context; payload can override.
const projectKeyOf = (payload, context) => payload?.projectKey ?? context.extension?.project?.key;

resolver.define('listVersions', ({ payload, context }) => service.listVersions(projectKeyOf(payload, context)));

resolver.define('getReleaseTrace', ({ payload, context }) =>
  service.getReleaseTrace(projectKeyOf(payload, context), payload.versionId, context),
);

resolver.define('getIssueTrace', ({ payload, context }) =>
  service.getIssueTrace(payload?.issueKey ?? context.extension?.issue?.key, context),
);

resolver.define('getConfig', ({ payload, context }) => service.getConfig(projectKeyOf(payload, context)));

resolver.define('setConfig', ({ payload, context }) => service.setConfig(projectKeyOf(payload, context), payload.config));

resolver.define('listSpaces', () => service.listSpaces());

resolver.define('publishEvidence', ({ payload, context }) =>
  service.publishEvidence(projectKeyOf(payload, context), payload.versionId, payload.spaceKey, context),
);

resolver.define('createSample', ({ payload, context }) => createSample(projectKeyOf(payload, context), payload.spaceKey));

resolver.define('removeSample', ({ payload, context }) => removeSample(projectKeyOf(payload, context)));

export const handler = resolver.getDefinitions();

// SPIKE action kept until Task 9 replaces it with the real Rovo actions.
export const spikePing = async (payload) => ({ ok: true, ts: new Date().toISOString(), note: payload?.note ?? null });
