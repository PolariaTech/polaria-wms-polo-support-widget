import { afterEach, describe, expect, it } from 'vitest';
import { elementoConFoco } from './foco';

const creados: HTMLElement[] = [];

afterEach(() => {
  creados.forEach((elemento) => elemento.remove());
  creados.length = 0;
});

function anadir(elemento: HTMLElement): HTMLElement {
  document.body.appendChild(elemento);
  creados.push(elemento);
  return elemento;
}

describe('elementoConFoco', () => {
  it('sin shadow root, devuelve el elemento enfocado del documento', () => {
    const boton = anadir(document.createElement('button'));
    boton.focus();
    expect(elementoConFoco()).toBe(boton);
  });

  it('dentro de un shadow root, devuelve el elemento de dentro y no el anfitrión', () => {
    const anfitrion = anadir(document.createElement('div'));
    const sombra = anfitrion.attachShadow({ mode: 'open' });
    const boton = document.createElement('button');
    sombra.appendChild(boton);
    boton.focus();
    expect(document.activeElement).toBe(anfitrion);
    expect(elementoConFoco()).toBe(boton);
  });
});
