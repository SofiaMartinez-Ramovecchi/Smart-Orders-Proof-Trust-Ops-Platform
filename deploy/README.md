# Despliegue en el VPS (compartido con MEDLAB)

Un solo VPS sirve los dos proyectos detrás de Caddy (puerto 80):

| Ruta | Qué es |
|---|---|
| `/smart-orders/` | Frontend (archivos estáticos en `/opt/smart-orders/web`) |
| `/smart-orders/api/*` | Backend NestJS en `127.0.0.1:4000` (Caddy quita el prefijo) |
| `/medicina/` | MEDLAB 3D (Node en `127.0.0.1:3000`, repo Medicina-UBA-med-lab) |
| `/` | Redirige a `/medicina/` |

- El Caddyfile compartido vive en el repo de MEDLAB (`deploy/Caddyfile`) → `/etc/caddy/Caddyfile`.
- `smart-orders.service` → `/etc/systemd/system/smart-orders.service` (usuario `smartorders`).
- Base de datos: PostgreSQL del sistema, base `smart_orders`, rol `smartorders`. Las migraciones corren solas al arrancar.
- Secretos en `/opt/smart-orders/.env` (permiso 600, nunca en git): `JWT_SECRET`, `DATABASE_URL`, `CORS_ORIGINS`,
  y opcionalmente `OWNER_EMAIL` / `OWNER_PASSWORD` para crear la cuenta de la plataforma.

## Actualizar
```bash
git push origin main
DEPLOY_HOST=root@<IP> ./deploy/desplegar.sh        # REF=origin/main por defecto
```
El frontend se compila con `VITE_BASE=/smart-orders/` y `VITE_API_URL=/smart-orders/api`.

Si algo sale mal, la versión anterior queda en `/opt/smart-orders/anterior/`:
`cd /opt/smart-orders && rm -rf web backend && mv anterior/* . && systemctl restart smart-orders`.
