// Submitted requests stay visible in the portfolio but do not restart onboarding.
export function portalEntry(cases) {
  const unfinished = cases.filter(item => item.status !== 'submitted');
  if (unfinished.length === 1) return { screen: 'onboarding', caseId: unfinished[0].id };
  if (unfinished.length > 1) return { screen: 'chooser', cases: unfinished };
  return { screen: 'properties' };
}
