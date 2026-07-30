<p align="center">
  <img src="./assets/wallmapu-logo-rounded.png" alt="wallmapu logo" width="220" />
</p>

# wallmapu 🐾

Marketplace de productos para mascotas que conecta clientes con tiendas minoristas y mayoristas por geolocalización. Proyecto personal full-stack de 3 capas: app móvil, API y panel de administración.

> ⚠️ Proyecto de portfolio — ya no está en producción activa. El demo desplegado usa datos ficticios.

## Arquitectura

```mermaid
graph TD
    A[📱 mobile-app<br/>React Native + Expo] -->|REST / JWT| C[⚙️ backend<br/>NestJS + TypeORM]
    B[🖥️ admin-panel<br/>React + Vite] -->|REST / JWT| C
    C --> D[(PostgreSQL + PostGIS<br/>Supabase)]
    C --> E[Cloudinary<br/>imágenes]
    C --> F[Mercado Pago<br/>suscripciones]
    C --> G[Resend<br/>emails]
```

| Capa | Carpeta | Repo original | Stack | Deploy |
|---|---|---|---|---|
| App móvil | [`mobile-app/`](./mobile-app) | [frontend-WallMapu](https://github.com/LumDev86/frontend-WallMapu) | React Native + Expo + TypeScript | — (ver demo abajo) |
| Backend | [`backend/`](./backend) | [Wall-MapuApi](https://github.com/LumDev86/Wall-MapuApi) | NestJS + TypeORM + PostgreSQL/PostGIS | [Cloud Run](https://wallmapu-api-661157162015.southamerica-east1.run.app/api) |
| Panel admin | [`admin-panel/`](./admin-panel) | [wallmapu-admin-hub](https://github.com/LumDev86/wallmapu-admin-hub) | React + Vite + shadcn/ui | [Vercel](https://admin-hub-rosy.vercel.app) |

> Cada carpeta mantiene su historial de commits original (importado con `git subtree`) y también existe como repo independiente en GitHub, por si preferís verlas por separado.

## Demo en vivo

- **Panel admin**: https://admin-hub-rosy.vercel.app
- **API + Swagger**: https://wallmapu-api-661157162015.southamerica-east1.run.app/api/docs

**Credenciales** (password `Demo1234!` para todas):

| Rol | Email |
|---|---|
| Admin | `admin@wallmapu.demo` |
| Mayorista | `mayorista@wallmapu.demo` |
| Minorista | `petshop@wallmapu.demo` |
| Cliente | `cliente@wallmapu.demo` |

## App móvil

La app no tiene una versión web navegable (usa mapas y sign-in nativos), así que se muestra vía un recorrido grabado corriendo en un emulador Android, contra el backend real desplegado:

<img src="./assets/mobile-app-demo.gif" alt="Recorrido de la app móvil wallmapu" width="320" />

> Nota: el mapa muestra la ubicación por defecto del emulador (California) en vez de Buenos Aires — es un artefacto de mockear el GPS en un emulador, no un bug de la app. En un dispositivo real usa la ubicación real del usuario.

## Funcionalidades principales

- 🗺️ Búsqueda de tiendas por proximidad geográfica
- 🛍️ Catálogo, carrito y pedidos
- 🏪 Gestión de tienda y productos para minoristas/mayoristas
- 💳 Suscripciones con Mercado Pago
- 📢 Banners promocionales geo-segmentados con aprobación admin
- 🎫 Mesa de ayuda / tickets de soporte
- 📊 Analíticas y reportes para administradores

## Autor

**Lucas Segovia** — [GitHub](https://github.com/LumDev86)
