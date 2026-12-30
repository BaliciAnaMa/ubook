export function academicEntry(data: FormData) {
  const field = (name: string) => String(data.get(name) ?? '').trim();
  const cohort = Number(field('cohort'));
  const year = Number(field('year'));
  const academicStart = cohort + year - 1;
  const reference = {
    title: field('referenceTitle'),
    author: field('referenceAuthor') || null,
    edition: field('referenceEdition') || null,
    publicationYear: field('referenceYear') ? Number(field('referenceYear')) : null,
    source: field('referenceSource'),
  };
  const hasReference = Object.values(reference).some(Boolean);
  if (hasReference && (!reference.title || !reference.source)) {
    throw new Error('Sursa și titlul sunt obligatorii pentru o referință bibliografică.');
  }
  return {
    faculty: field('faculty'),
    program: field('program'),
    programCode: field('programCode'),
    studyForm: field('studyForm'),
    duration: Number(field('duration')),
    cohort,
    academicYear: academicStart + '-' + (academicStart + 1),
    version: field('version'),
    name: field('name'),
    disciplineKey: field('disciplineKey'),
    code: field('code'),
    year,
    semester: Number(field('semester')),
    credits: field('credits') ? Number(field('credits')) : null,
    source: field('source'),
    consultedAt: field('consultedAt'),
    bibliography: hasReference ? [reference] : [],
  };
}
