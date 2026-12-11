// Keep normal page scrolling available even when the pointer is over a 3D car.
// Ctrl + wheel (including trackpad pinch) deliberately zooms the model.
export function preservePageScroll(canvas) {
  const previousTouchAction = canvas.style.touchAction;
  canvas.style.touchAction = 'pan-y';
  const wheel = (event) => {
    if (!event.ctrlKey) event.stopImmediatePropagation();
  };
  canvas.addEventListener('wheel', wheel, { capture: true, passive: true });
  return () => {
    canvas.removeEventListener('wheel', wheel, true);
    canvas.style.touchAction = previousTouchAction;
  };
}
