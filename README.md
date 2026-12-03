# Compras de casa

App web para que en casa avisen qué productos faltan, con notificaciones push al celular del dueño.

- `public/`: la página (index.html, app.js, service worker, fotos)
- `netlify/functions/api.mjs`: guarda la lista en Netlify Blobs y envía las notificaciones (web-push)

## Variables de entorno en Netlify
VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, ADMIN_PIN (ver el archivo de claves que no se sube al repositorio).

## Uso
- Empleada: abre la página, pestaña "Avisar", toca lo que falta.
- Dueño: pestaña "Por comprar" > ingresa ADMIN_PIN > "Activar notificaciones" > "Enviar una prueba".
- iPhone: primero "Compartir > Agregar a pantalla de inicio" y abrir desde el ícono (iOS 16.4 o más).
