// Small client-side touches. No build step needed — this loads as a plain script.
document.addEventListener('DOMContentLoaded', function () {
  // Warn before navigating away from the upload form if fields have been filled in.
  var uploadForm = document.querySelector('.upload-panel form');
  if (uploadForm) {
    var dirty = false;
    uploadForm.addEventListener('input', function () { dirty = true; });
    uploadForm.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) {
      if (dirty) e.preventDefault();
    });
  }
});
