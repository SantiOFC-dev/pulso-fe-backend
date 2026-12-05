# Despliegue en Contabo Ubuntu — staging primero

> No ejecutar sobre producción hasta confirmar el VPS correcto, el dominio, el usuario SSH y que existe un respaldo restaurable del sitio actual.

## 1. Preparar el servidor
```bash
sudo apt update
sudo apt install -y nginx postgresql postgresql-contrib ca-certificates curl
```
Instalar Node.js 22 LTS desde la documentación oficial de Node.js para Ubuntu y verificar:
```bash
node --version
npm --version
```

## 2. Crear usuario y base de datos
```bash
sudo adduser --system --group --home /opt/pulso pulso
sudo -u postgres psql
```
Dentro de `psql`, crear un rol y base con una contraseña larga generada localmente:
```sql
CREATE ROLE pulso_app LOGIN PASSWORD 'REEMPLAZAR_POR_SECRETO_ALEATORIO';
CREATE DATABASE pulso_de_fe OWNER pulso_app;
\\q
```
No reutilizar la contraseña de administrador del sitio ni una clave que haya estado en el ZIP. Mantener PostgreSQL escuchando en localhost.

## 3. Copiar el proyecto
Subir el ZIP limpio al servidor mediante SCP/SFTP, verificar su checksum, extraerlo en `/opt/pulso-de-fe-api`, y asignar propietario:
```bash
sudo chown -R pulso:pulso /opt/pulso-de-fe-api
cd /opt/pulso-de-fe-api
sudo -u pulso npm install --omit=dev
```
Al preparar una entrega de producción, generar y revisar `package-lock.json` en un entorno Node 22 y después preferir `npm ci --omit=dev`.

## 4. Configurar secretos
```bash
sudo install -d -o root -g pulso -m 0750 /etc/pulso-de-fe
sudo nano /etc/pulso-de-fe/api.env
sudo chown root:pulso /etc/pulso-de-fe/api.env
sudo chmod 0640 /etc/pulso-de-fe/api.env
```
Contenido mínimo:
```dotenv
NODE_ENV=production
API_HOST=127.0.0.1
API_PORT=3021
PUBLIC_SITE_URL=https://pulsodefe.org
DATABASE_URL=postgresql://pulso_app:CONTRASENA_URL_ENCODED@127.0.0.1:5432/pulso_de_fe
DB_POOL_MAX=10
TRUST_PROXY=loopback
CORS_ORIGINS=https://pulsodefe.org
```
Si la contraseña contiene caracteres especiales, codificarla correctamente para URL. Añadir claves de integraciones solo cuando se habiliten y tras rotarlas.

## 5. Aplicar migraciones
```bash
cd /opt/pulso-de-fe-api
sudo -u pulso bash -c 'set -a; . /etc/pulso-de-fe/api.env; set +a; npm run db:migrate'
```
Si la contraseña incluye espacios, `#`, `$` u otros caracteres especiales, no usar el `env $(...)` anterior; cargar el archivo con un mecanismo seguro de entorno y ejecutar como usuario de servicio.

## 6. Configurar systemd
Copiar `deploy/systemd/pulso-de-fe-api.service` a `/etc/systemd/system/`, ajustar `WorkingDirectory` si se cambia la ruta y verificar que el directorio de logs indicado exista o retirar `ReadWritePaths` si la aplicación no escribe archivos:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pulso-de-fe-api
sudo systemctl status pulso-de-fe-api
journalctl -u pulso-de-fe-api -n 100 --no-pager
```

## 7. Publicar solo el prefijo API en Nginx
Integrar `deploy/nginx/pulsodefe-api.conf` dentro del bloque HTTPS existente de `pulsodefe.org`. No reemplazar el virtual host completo. Verificar y recargar:
```bash
sudo nginx -t
sudo systemctl reload nginx
```
El puerto 3021 debe permanecer cerrado desde Internet. Solo Nginx debe exponer `/api/v1/`.

## 8. Verificación
```bash
curl -fsS http://127.0.0.1:3021/api/v1/health
curl -fsS https://pulsodefe.org/api/v1/health
```
La respuesta debe indicar `ok: true` y `database: connected`. Probar envío de una petición de prueba y comprobar que NO aparece en GET público por defecto.

## 9. Reversión
Si falla la verificación, retirar temporalmente el `location /api/v1/` añadido a Nginx, ejecutar `nginx -t` y recargar. Detener el servicio API. El frontend y backend legado deben seguir intactos; no eliminar SQLite ni cambiar rutas antiguas hasta completar la migración.
