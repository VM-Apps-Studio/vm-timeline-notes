// हर button का data-action यहीं से चलता है
const registry = new Map();
export const register = map => Object.entries(map).forEach(([k, fn]) => registry.set(k, fn));
export function listen(onError) {
  let chain = Promise.resolve();
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    chain = chain.then(() => registry.get(target.dataset.action)?.(target.dataset.id)).catch(onError);
  });
}
