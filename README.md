# PaySandbox frontend

Frontend React + Vite del sandbox B2B multi-tenant. Configura `VITE_API_URL` con la URL base del backend FastAPI.

La pantalla de configuración consume `GET` y `PUT /api/v1/configurations/{product_id}` con el token de sesión. Muestra los productos habilitados para la empresa y guarda el monto máximo por transacción, el límite diario, los usuarios bloqueados y los errores simulados que admite actualmente el backend.

## Ejecutar

```bash
npm install
npm run dev
```

Las credenciales incluidas son únicamente de prueba.
