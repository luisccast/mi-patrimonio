# Mi patrimonio

App personal de finanzas para el iPhone: patrimonio neto, cuentas, gastos e inversiones, en soles y dólares.
Funciona como web app instalable (sin App Store) y **todos los datos se guardan solo en el teléfono**.

## Instalar en el iPhone

1. En GitHub: **Settings › Pages › Build and deployment** › Source: *Deploy from a branch* › Branch: `main` / `(root)` › **Save**.
2. Espera 1–2 minutos y abre en **Safari** la dirección que muestra esa página (por ejemplo `https://TU-USUARIO.github.io/mi-patrimonio/`).
3. Toca **Compartir › Agregar a pantalla de inicio**.
4. Abre la app siempre desde ese ícono: ahí tus datos quedan guardados de forma permanente y funciona sin internet.

## Funciones

- Cuentas de ahorro, corriente, tarjetas de crédito, efectivo y billeteras (Yape/Plin), en S/ o US$.
- Movimientos: gastos, ingresos y transferencias, con categorías automáticas para comercios peruanos.
- Inversiones: depósitos a plazo, fondos mutuos, AFP, acciones, cripto, con ganancia y evolución.
- Presupuesto mensual y gasto semanal.
- Importación de estados de cuenta (Excel o CSV) de BCP, Interbank, BBVA, Scotiabank, etc.
- Importación de pagos con Apple Pay mediante una automatización de Atajos (guía dentro de la app, en **Más**).
- Respaldo y restauración en un archivo JSON.

## Privacidad y cifrado

- El repositorio solo contiene el código. Tus cuentas y movimientos nunca salen del teléfono.
- Al abrir la app por primera vez creas un código. Los datos se guardan cifrados con **AES-256-GCM**, con una clave derivada de tu código (PBKDF2-SHA256, 600 000 iteraciones). Sin el código no se pueden leer.
- La app se bloquea sola tras 1 minuto en segundo plano o 5 minutos sin uso, y desde **Más › Seguridad**.
- Los respaldos (**Más › Respaldo**) también van cifrados: para restaurarlos se necesita el código que estaba vigente al crearlos.
- **Si olvidas el código, los datos no se pueden recuperar.** Guárdalo en las contraseñas del iPhone; la app lo ofrece para autocompletar con Face ID.
- Si borras la app de la pantalla de inicio, sus datos se borran con ella: haz respaldos periódicos.

## Actualizar la app

Al cambiar archivos, sube el número de `VERSION` en `sw.js` para que el teléfono descargue la versión nueva.
