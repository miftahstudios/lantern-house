// Keyboard controls. Mouse and touch use the buttons in the page.
export function bindControls(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    const lower = key.toLowerCase();
    // Leave a focused slider or menu button its own keys.
    if ((lower === ' ' || lower.startsWith('arrow')) && event.target.closest?.('.overlay')) return;
    let handled = true;

    switch (lower) {
      case 'a':
      case 'arrowleft':
        handlers.onDoor('west');
        break;
      case 'd':
      case 'arrowright':
        handlers.onDoor('east');
        break;
      case 'q':
        handlers.onLamp('west');
        break;
      case 'e':
        handlers.onLamp('east');
        break;
      case ' ':
      case 's':
        handlers.onMirrors();
        break;
      case 'm':
        handlers.onMute();
        break;
      case 'p':
        handlers.onPause();
        break;
      default:
        handled = false;
    }

    if (handled) event.preventDefault();
  });
}
