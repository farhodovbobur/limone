import { DocumentForm, type DocumentKind } from '../components/DocumentForm';

export const IssuePage = () => <Document kind="issue" />;
export const CountPage = () => <Document kind="count" />;

function Document({ kind }: { kind: DocumentKind }) {
  return <DocumentForm key={kind} kind={kind} />;
}
