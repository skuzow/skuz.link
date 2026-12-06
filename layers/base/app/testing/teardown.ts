type Mounted = { unmount: () => void } | undefined;

export const unmountAndClearBody = (...mounted: Mounted[]) => {
  // why: Vue patches the DOM it mounted, so clearing the body first breaks the unmount
  for (const wrapper of mounted) wrapper?.unmount();
  document.body.innerHTML = '';
};
