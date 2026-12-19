// Response helper shared by the Jira and Confluence request wrappers in service.js.

/** Parses a fetch-style response body as JSON; an empty body (201/204 writes) becomes null. */
export async function readJson(res) {
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
