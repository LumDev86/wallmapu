# wallmapu 🐾

Marketplace de productos para mascotas que conecta clientes con tiendas minoristas y mayoristas por geolocalización. Proyecto personal full-stack de 3 capas: app móvil, API y panel de administración.

> ⚠️ Proyecto de portfolio — ya no está en producción activa. El demo desplegado usa datos ficticios.

## Arquitectura

```mermaid
graph TD
    A[📱 App móvil<br/>React Native + Expo] -->|REST / JWT| C[⚙️ Wall-MapuApi<br/>NestJS + TypeORM]
    B[🖥️ admin-hub<br/>React + Vite] -->|REST / JWT| C
    C --> D[(PostgreSQL + PostGIS<br/>Supabase)]
    C --> E[Cloudinary<br/>imágenes]
    C --> F[Mercado Pago<br/>suscripciones]
    C --> G[Resend<br/>emails]
```

| Capa | Repo | Stack | Deploy |
|---|---|---|---|
| App móvil | [frontend-WallMapu](https://github.com/LumDev86/frontend-WallMapu) | React Native + Expo + TypeScript | — (ver demo abajo) |
| Backend | [Wall-MapuApi](https://github.com/LumDev86/Wall-MapuApi) | NestJS + TypeORM + PostgreSQL/PostGIS | [Cloud Run](https://wallmapu-api-661157162015.southamerica-east1.run.app/api) |
| Panel admin | [wallmapu-admin-hub](https://github.com/LumDev86/wallmapu-admin-hub) | React + Vite + shadcn/ui | [Vercel](https://admin-hub-rosy.vercel.app) |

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

La app no tiene una versión web navegable (usa mapas y sign-in nativos). Recorrido de las pantallas principales:

<!-- TODO: agregar GIF/video del recorrido de la app -->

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
