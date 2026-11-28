/**
 * Extracts the top-level caller workflow filename from a GitHub OIDC
 * `workflow_ref` claim.
 *
 * The claim has the form `<owner>/<repo>/.github/workflows/<file>@<ref>`, where
 * `<ref>` can be a branch such as `refs/heads/feature/x` (contains slashes) or a
 * tag. The `@` separates the path from the ref, so the ref must be removed
 * before the last path segment is taken. Splitting on `/` first returns the
 * branch name instead, which is the bug this module exists to prevent.
 *
 * @param {unknown} workflowRef
 * @returns {string | undefined}
 */
export function callerWorkflowFile(workflowRef) {
  if (typeof workflowRef !== 'string' || workflowRef === '') return undefined;
  const path = workflowRef.split('@')[0];
  return path.split('/').at(-1) || undefined;
}
