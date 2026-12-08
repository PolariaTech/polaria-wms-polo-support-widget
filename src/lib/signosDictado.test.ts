import { describe, expect, it } from 'vitest';
import { abrirPreguntas } from './signosDictado';

const CASOS_ES = [
  { id: 'W-SIG-01', entrada: 'Hola Polo, cómo va mi pedido?', salida: 'Hola Polo, ¿cómo va mi pedido?' },
  { id: 'W-SIG-02', entrada: 'Cómo va mi pedido?', salida: '¿Cómo va mi pedido?' },
  {
    id: 'W-SIG-03',
    entrada: 'La caja llegó rota, el video está abajo. Me ayudas?',
    salida: 'La caja llegó rota, el video está abajo. ¿Me ayudas?',
  },
  { id: 'W-SIG-04', entrada: 'Si la caja llegó rota, qué hago?', salida: 'Si la caja llegó rota, ¿qué hago?' },
  { id: 'W-SIG-05', entrada: 'El pedido llegó, verdad?', salida: 'El pedido llegó, ¿verdad?' },
  {
    id: 'W-SIG-06',
    entrada: 'Llegó el pedido de Ana, Luis y Marta?',
    salida: '¿Llegó el pedido de Ana, Luis y Marta?',
  },
  { id: 'W-SIG-07', entrada: 'Revisé la orden, por qué no cierra?', salida: 'Revisé la orden, ¿por qué no cierra?' },
  { id: 'W-SIG-08', entrada: 'Versión 3.5 lista?', salida: '¿Versión 3.5 lista?' },
  {
    id: 'W-SIG-09',
    entrada: '¿Ya llegó? Y mi factura, dónde está?',
    salida: '¿Ya llegó? Y mi factura, ¿dónde está?',
  },
  { id: 'W-SIG-10', entrada: 'No puedo cerrar la recepción.', salida: 'No puedo cerrar la recepción.' },
  { id: 'W-SIG-11', entrada: 'Falta la orden, porque no llegó?', salida: '¿Falta la orden, porque no llegó?' },
];

describe('abrirPreguntas en español', () => {
  it.each(CASOS_ES)('[$id] "$entrada" queda como "$salida"', ({ entrada, salida }) => {
    expect(abrirPreguntas(entrada, 'es-CO')).toBe(salida);
  });

  it('[W-SIG-13] aplicarla dos veces da lo mismo que una vez', () => {
    const entrada = 'Hola Polo, cómo va mi pedido?';
    const una = abrirPreguntas(entrada, 'es-CO');
    expect(abrirPreguntas(una, 'es-CO')).toBe(una);
  });

  it('con datos de forma real: números con coma, texto largo y cadena vacía', () => {
    expect(abrirPreguntas('Pedí 2,5 kg, verdad?', 'es-CO')).toBe('Pedí 2,5 kg, ¿verdad?');
    expect(abrirPreguntas('Hola. Llegó el pedido 1234, ya lo revisé. Y la factura, dónde está? Gracias.', 'es-CO')).toBe(
      'Hola. Llegó el pedido 1234, ya lo revisé. Y la factura, ¿dónde está? Gracias.',
    );
    expect(abrirPreguntas('', 'es-CO')).toBe('');
  });
});

describe('abrirPreguntas fuera de español', () => {
  it('[W-SIG-12] con en-US no cambia el texto', () => {
    expect(abrirPreguntas('how is it?', 'en-US')).toBe('how is it?');
  });
});
