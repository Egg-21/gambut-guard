/** The "Keyboard shortcuts" dialog (with the credits). A native modal <dialog> keeps focus inside it. */
import { byId } from './dom.js';

const dialog = () => byId('shortcuts-dialog');

export const isShortcutsOpen = () => dialog().open;

export function openShortcuts() {
  if (isShortcutsOpen()) return;
  dialog().showModal();
  byId('shortcuts-close-button').focus();
}

export function closeShortcuts() {
  if (!isShortcutsOpen()) return;
  dialog().close();
  byId('shortcuts-button').focus();
}

export const toggleShortcuts = () => (isShortcutsOpen() ? closeShortcuts() : openShortcuts());

export function initShortcutsDialog() {
  byId('shortcuts-button').addEventListener('click', toggleShortcuts);
  byId('shortcuts-close-button').addEventListener('click', closeShortcuts);
  dialog().addEventListener('cancel', (event) => {              // Esc
    event.preventDefault();
    closeShortcuts();
  });
}
