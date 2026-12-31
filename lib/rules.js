// The fixed rules. This is ordinary code, not AI, so the answer is always the same.
// A file is difficult if something is still missing, conflicting, or on a limit.

export function buildingAges(file, thisYear) {
  return file.built.map((year) => thisYear - year);
}

export function labelFile(file, { openProblems = [], ageLimit, thisYear }) {
  const reasons = [];
  if (openProblems.includes("missing")) reasons.push("Missing");
  if (openProblems.includes("conflicting")) reasons.push("Conflicting");
  // No year built anywhere means we cannot work out an age at all. That is not
  // the same as a young building, so it must not quietly pass as clear.
  const ages = buildingAges(file, thisYear);
  const oldest = ages.length ? Math.max(...ages) : NaN;
  if (Number.isNaN(oldest)) reasons.push("Unsure"); // if we can't tell, treat it as difficult
  else if (oldest >= ageLimit) reasons.push("On a limit");
  return { label: reasons.length ? "Difficult" : "Clear", reasons };
}
