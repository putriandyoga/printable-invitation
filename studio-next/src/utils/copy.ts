type Named = { copyOf?: unknown; couple?: { bride?: { short?: string }; groom?: { short?: string } } };

/**
 * A Duplicate (project.copyOf, additive) is shown as "(copy)" until either short name is changed,
 * so the copy and the couple it came from can be told apart in the list.
 */
export function isUnrenamedCopy(p: Named) {
  const c = p.copyOf as { bride?: unknown; groom?: unknown } | undefined;
  return !!c && typeof c === "object" && c.bride === p.couple?.bride?.short && c.groom === p.couple?.groom?.short;
}
