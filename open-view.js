/* A shared address such as /views/tabs/supply/ exists for link previews, which never see the part of an address after "#".
   A person who follows it wants the view itself, so this page hands them on. It replaces its own entry in the history, so
   the Back button leads to where the link was found. Without scripts the page shows the same link. */
(() => {
  const link = document.querySelector("a[data-open]"), part = location.hash.slice(1);
  if (!link || link.origin !== location.origin) return;
  // What stands behind the "#" names a drawing of the view, and a day on it: /views/tabs/today/#fed-backstops/2026-11-30. In a
  // view of two currencies the one in hand goes before it: /views/tabs/fx-materials/#inr/es-question
  if (link.hash && /^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)?(\/\d{4}-\d{2}-\d{2})?$/.test(part)) link.hash += `/${part}`;
  location.replace(link.href);
})();
