export { cn } from 'cn';

/** Põe o cursor no fim do campo. Usado nos campos em que os dígitos entram pela direita. */
export function cursorNoFim(campo: HTMLInputElement) {
  requestAnimationFrame(() => campo.setSelectionRange(campo.value.length, campo.value.length));
}
