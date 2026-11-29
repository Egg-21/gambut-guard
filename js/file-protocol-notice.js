/**
 * A classic (non-module) script, so it still runs when index.html is opened with a double-click.
 * Browsers block JavaScript modules on file:// pages, so the simulator cannot start there;
 * this shows a short explanation instead of a page that silently does nothing.
 */
(function showNoticeOnFileProtocol() {
  'use strict';
  if (window.location.protocol !== 'file:') return;
  document.addEventListener('DOMContentLoaded', function revealNotice() {
    const notice = document.getElementById('file-protocol-notice');
    if (notice) notice.hidden = false;
  });
}());
