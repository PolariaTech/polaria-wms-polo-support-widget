# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Equipo de bodega y oficina que trabaja en Polaria WMS (operarios, supervisores y administrativos). Abren el chat desde el computador para resolver un problema o pedir soporte sin salir de lo que están haciendo.

## Product Purpose

Widget de soporte embebido en Polaria WMS. La persona escribe, dicta o adjunta una imagen o un video, y Polo responde y registra el caso cuando hace falta. El éxito es que resuelva o reporte su problema sin abandonar su tarea.

## Operating Context

- Va dentro del WMS (script embebido en un shadow root) como botón flotante, ventana compacta o pantalla completa.
- Dos backends: `polo` (API de Polo, con el rediseño aprobado) y `n8n` (el anterior, que no cambia).
- Idiomas: español y inglés.

## Capabilities and Constraints

- Texto, dictado por voz del navegador (sin enviar audio), imagen y video; historial de conversaciones.
- No envía ni reproduce notas de voz.
- Todo lo que el widget necesita (fuente e ilustraciones) va dentro del propio archivo: la página anfitriona no aporta estilos.

## Brand Commitments

- Nombre: Polo. Encabezado «Polo Support».
- Isotipo e ilustraciones de Polo de la marca Polaria.
- El diseño aprobado y vinculante está en `polaria-wms-polo-support-api/specs/014-widget/diseno.md` y `maquetas/rediseno-polo.html`; la fuente elegida es Inter.

## Product Principles

- No interrumpir la tarea de quien pide ayuda.
- Decir con claridad qué está pasando (escuchando, subiendo, trabajando, falló) y cómo seguir.
- Lo aprobado en la maqueta se respeta; un cambio de diseño se consulta antes.

## Accessibility & Inclusion

WCAG AA. Uso completo con teclado y respeto de `prefers-reduced-motion`. Si un color aprobado no alcanza el contraste mínimo, se muestra y decide el dueño.
