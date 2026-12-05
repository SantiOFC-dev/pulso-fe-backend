<div align="center">

# ⚡ Pulso de Fe API (`api.pulsodefe.org`)

**Backend REST v1 de Pulso de Fe — Oración, Testimonios, Academias y Analítica**

[![API Docs](https://img.shields.io/badge/Docs-api.pulsodefe.org%2Fdocs-38bdf8?style=for-the-badge)](https://api.pulsodefe.org/docs)
[![Health](https://img.shields.io/badge/Health-%2Fapi%2Fv1%2Fhealth-10b981?style=for-the-badge)](https://api.pulsodefe.org/api/v1/health)
[![Sitio Web](https://img.shields.io/badge/Web-pulsodefe.org-f59e0b?style=for-the-badge)](https://pulsodefe.org/)

[📖 Documentación Interactiva](https://api.pulsodefe.org/docs) · [📋 Catálogo JSON](https://api.pulsodefe.org/api/v1/catalog) · [🌐 Sitio Principal](https://pulsodefe.org/)

</div>

---

## 🧭 Endpoints Principales

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :---: | :--- |
| `GET` | `/`, `/health`, `/api/health`, `/api/v1/health` | 🔓 Abierto (`CORS *`) | Estado de la API y conexión PostgreSQL |
| `GET` | `/docs`, `/api/v1/docs` | 🔓 Abierto | Documentación y probador interactivo |
| `GET` | `/catalog`, `/api/catalog`, `/api/v1/catalog` | 🔓 Abierto (`CORS *`) | Catálogo de recursos disponibles |
| `GET` | `/api/v1/prayers` | 🔓 Abierto (`CORS *`) | Peticiones de oración públicas |
| `POST` | `/api/v1/prayers` | 🛡️ Origen confiable | Enviar petición de oración |
| `GET` | `/api/v1/testimonials` | 🔓 Abierto (`CORS *`) | Testimonios aprobados |
| `POST` | `/api/v1/testimonials` | 🛡️ Origen confiable | Enviar testimonio |
| `GET` | `/api/v1/academies/courses` | 🔓 Abierto (`CORS *`) | Cursos de academias |
| `GET/POST` | `/api/v1/analytics/*` | 🛡️ Origen confiable | Analítica del sitio |

<details>
<summary><b>🛡️ Seguridad, CORS y Pruebas</b></summary>

- **Helmet + Rate Limit** (`100` peticiones / 15 min por IP).
- **CORS Inteligente**: lecturas públicas `GET` abiertas (`*`), escritura `POST`/`DELETE` restringida a `*.pulsodefe.org`, `localhost`, `capacitor://localhost` y `CORS_ORIGINS`.

```bash
npm install
npm start
```

</details>
