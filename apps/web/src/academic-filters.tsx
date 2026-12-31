import { useState } from 'react';
import { academicYears, catalogPath, changeAcademicScope, type AcademicScope, type DisciplinePage } from './catalog-api';
import { CatalogState, Pagination, useCatalog } from './catalog-ui';

type ScopeProps = { scope: AcademicScope; onChange: (scope: AcademicScope) => void };

export function AcademicFields({ scope, onChange, admin = false, version = 0 }: ScopeProps & { admin?: boolean; version?: number }) {
  const endpoint = admin ? 'admin/disciplines' : 'disciplines';
  const result = useCatalog<DisciplinePage>(endpoint, version);
  const { faculty, programId, year } = scope;
  const contextualPath = catalogPath(endpoint, { faculty, programId, year });
  const context = useCatalog<DisciplinePage>(contextualPath === endpoint ? '' : contextualPath, version);
  const semesters = (contextualPath === endpoint ? result : context)?.data?.availableSemesters ?? [];
  const programs = result?.data?.academicPrograms ?? [];
  const scopedPrograms = programs.filter(program => !scope.faculty || program.faculty === scope.faculty);
  const years = academicYears(programs, scope.faculty, scope.programId);
  const change = (key: keyof AcademicScope, value: string) => onChange(changeAcademicScope(scope, key, value));
  return <>
    <label className="field">Facultate<select name="faculty" value={scope.faculty} onChange={event => change('faculty', event.target.value)}>
      <option value="">Toate facultățile</option>
      {scope.faculty && !result?.data?.faculties.includes(scope.faculty) && <option value={scope.faculty}>{scope.faculty}</option>}
      {result?.data?.faculties.map(faculty => <option key={faculty} value={faculty}>{faculty}</option>)}
    </select></label>
    <label className="field">Program de studii<select name="programId" value={scope.programId} onChange={event => change('programId', event.target.value)}>
      <option value="">Toate programele</option>
      {scope.programId && !scopedPrograms.some(program => program.id === scope.programId) && <option value={scope.programId}>Programul selectat</option>}
      {scopedPrograms.map(program => <option key={program.id} value={program.id}>
        {program.name} · {program.studyForm}{scope.faculty ? '' : ' · ' + program.faculty}
      </option>)}
    </select></label>
    <label className="field">An de studiu<select name="year" value={scope.year} onChange={event => change('year', event.target.value)}>
      <option value="">Toți anii</option>
      {years.map(year => <option key={year} value={year}>Anul {year}</option>)}
    </select></label>
    <label className="field">Semestru<select name="semester" value={scope.semester} onChange={event => change('semester', event.target.value)}>
      <option value="">Ambele semestre</option>
      {semesters.map(semester => <option key={semester} value={semester}>Semestrul {semester}</option>)}
    </select></label>
  </>;
}

export function DisciplinePicker(props: ScopeProps & { required?: boolean; initialLabel?: string }) {
  const { scope } = props;
  return <ScopedDisciplinePicker key={JSON.stringify([scope.faculty, scope.programId, scope.year, scope.semester])} {...props} />;
}

function ScopedDisciplinePicker({ scope, onChange, required, initialLabel }: ScopeProps & { required?: boolean; initialLabel?: string }) {
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [label, setLabel] = useState(initialLabel || 'Disciplina selectată');
  const { faculty, programId, year, semester } = scope;
  const result = useCatalog<DisciplinePage>(catalogPath('disciplines', { faculty, programId, year, semester, q, page }));
  const entries = result?.data?.items ?? [];
  function search() {
    setQ(draft.trim());
    setPage(1);
  }
  return <>
    <div className="academic-search">
      <label className="field">Caută după nume sau cod<input type="search" maxLength={120} value={draft}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); search(); } }}
        onChange={event => setDraft(event.target.value)} /></label>
      <button type="button" onClick={search}>Caută disciplina</button>
    </div>
    <label className="field">{required ? 'Disciplină (obligatoriu)' : 'Disciplină'}
      <select name="entryId" value={scope.entryId} required={required} onChange={event => {
        setLabel(event.target.selectedOptions[0]?.textContent ?? '');
        onChange({ ...scope, entryId: event.target.value });
      }}>
        <option value="">{required ? 'Alege disciplina' : 'Toate disciplinele'}</option>
        {scope.entryId && !entries.some(entry => entry.id === scope.entryId) && <option value={scope.entryId}>{label}</option>}
        {entries.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {entry.programCode} · anul {entry.year} · sem. {entry.semester} · {entry.academicYear}</option>)}
      </select>
    </label>
    {result?.data ? <>
      {!entries.length && <p className="muted" role="status">Nu sunt discipline verificate pentru această selecție.</p>}
      <Pagination result={result.data} change={setPage} />
    </> : <CatalogState result={result} />}
  </>;
}
