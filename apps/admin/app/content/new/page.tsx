import { emptyDraft } from '@/lib/content';

import { PieceEditor } from '../[id]/edit/piece-editor';

export default function NewPiecePage() {
  return (
    <main className="page" style={{ maxWidth: 1280 }}>
      <PieceEditor
        id={null}
        initial={emptyDraft()}
        status="draft"
        publishAt={null}
        audio={[]}
        serverErrors={[]}
      />
    </main>
  );
}
