export const autoCleanupDom = () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
};
