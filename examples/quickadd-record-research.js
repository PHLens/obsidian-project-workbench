// Optional QuickAdd entry point; Workbench owns the dialog, format, and writes.
module.exports = async function recordResearch({ app, quickAddApi }) {
  const manager = app.plugins;
  const workbench = manager?.getPlugin?.('research-workbench') ?? manager?.plugins?.['research-workbench'];
  if (!workbench || typeof workbench.recordResearch !== 'function') {
    throw new Error('Project Workbench is not ready. Enable or reload it before recording research.');
  }
  let selection;
  try { selection = quickAddApi?.utility?.getSelection?.(); } catch { /* No selection outside an editor. */ }
  const options = typeof selection === 'string' && selection ? { initialBody: selection } : {};
  return workbench.recordResearch(options);
};
