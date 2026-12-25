import { saveWordChanges, sendWordChangesOnLeave } from '../../services/vocabularyStudioService';
import { createOutbox } from './outbox';

/** The one way in which the pages change words. It outlives them, so leaving a page doesn't stop it. */
const wordChanges = createOutbox({ save: saveWordChanges, storage: () => localStorage });
export default wordChanges;

if (typeof window !== 'undefined') {
  window.addEventListener('online', wordChanges.flush);
  // The changes stay stored as well: if this doesn't arrive, the next visit sends them.
  window.addEventListener('pagehide', () => { if (wordChanges.pending().length) sendWordChangesOnLeave(wordChanges.pending()); });
}
