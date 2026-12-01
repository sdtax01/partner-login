// jsdom lacks matchMedia; default to a desktop viewport. Tests can override via setViewport().
type Listener = () => void;
let desktop = true;
const listeners = new Set<Listener>();

export function setViewport(isDesktop: boolean) {
  desktop = isDesktop;
  listeners.forEach((l) => l());
}

export function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      get matches() {
        return /min-width/.test(query) ? desktop : false;
      },
      media: query,
      addEventListener: (_: string, l: Listener) => listeners.add(l),
      removeEventListener: (_: string, l: Listener) => listeners.delete(l),
      addListener: (l: Listener) => listeners.add(l),
      removeListener: (l: Listener) => listeners.delete(l),
      dispatchEvent: () => false,
      onchange: null,
    }),
  });
}
