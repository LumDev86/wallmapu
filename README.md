# WallMapu CRM

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/Logo-WallMapu.png">
    <source media="(prefers-color-scheme: light)" srcset="public/Logo-WallMapu.png">
    <img src="public/Logo-WallMapu.png" alt="WallMapu Logo" width="200"/>
  </picture>

  <br/><br/>

  <p align="center">
    <strong>Sistema de gestión integral para tu negocio</strong>
  </p>

  <p align="center">
    Gestiona usuarios, suscripciones y soporte desde un solo lugar
  </p>
</div>

---

<p align="center">
  <img src="https://img.shields.io/badge/React-18-blue?style=for-the-badge&logo=react" alt="React"/>
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Vite-5-purple?style=for-the-badge&logo=vite" alt="Vite"/>
  <img src="https://img.shields.io/badge/Tailwind-3-blue?style=for-the-badge&logo=tailwindcss" alt="Tailwind"/>
</p>

---

## 📋 Características

- ✅ **Gestión de Usuarios** - Administra usuarios con diferentes roles y permisos
- ✅ **Control de Suscripciones** - Seguimiento completo de planes y pagos
- ✅ **Mesa de Ayuda** - Sistema de tickets para soporte al cliente
- ✅ **Reportes Detallados** - Analiza el rendimiento de tu negocio con métricas en tiempo real
- ✅ **Dashboard Intuitivo** - Panel de control con KPIs y estadísticas clave
- ✅ **Autenticación Segura** - Sistema de login con validación y gestión de sesiones
- ✅ **Diseño Responsive** - Interfaz adaptable a diferentes dispositivos

## 🚀 Tecnologías

### Frontend
- **React 18** - Biblioteca de interfaz de usuario
- **TypeScript** - Tipado estático para JavaScript
- **Vite** - Build tool y dev server de nueva generación
- **Tailwind CSS** - Framework de utilidades CSS
- **shadcn/ui** - Componentes de UI accesibles y personalizables
- **React Router** - Enrutamiento del lado del cliente
- **Lucide React** - Iconos modernos

### Herramientas
- **React Query** - Gestión de estado del servidor
- **React Hook Form** - Manejo de formularios
- **Zod** - Validación de esquemas
- **date-fns** - Utilidades para fechas
- **Recharts** - Gráficos y visualizaciones

## 💻 Instalación

### Prerrequisitos
- Node.js 18 o superior
- npm o yarn

### Pasos

1. Clona el repositorio:
```bash
git clone https://github.com/tu-usuario/CRM-WallMapu.git
cd CRM-WallMapu
```

2. Instala las dependencias:
```bash
npm install
```

3. Inicia el servidor de desarrollo:
```bash
npm run dev
```

4. Abre tu navegador en `http://localhost:8080`

## 📝 Scripts Disponibles

```bash
npm run dev          # Inicia el servidor de desarrollo
npm run build        # Genera el build de producción
npm run build:dev    # Genera el build en modo desarrollo
npm run lint         # Ejecuta el linter
npm run preview      # Preview del build de producción
```

## 🔐 Credenciales de Demo

Para acceder al sistema de demostración, puedes usar las siguientes credenciales:

### Administrador
- **Email**: `admin@crm.com`
- **Password**: `admin123`

### Super Administrador
- **Email**: `superadmin@crm.com`
- **Password**: `super123`

## 📁 Estructura del Proyecto

```
CRM-WallMapu/
├── public/
│   └── Logo-WallMapu.png      # Logo de la aplicación
├── src/
│   ├── components/
│   │   ├── dashboard/          # Componentes del dashboard
│   │   ├── layout/             # Componentes de layout (Sidebar, TopBar, Logo)
│   │   └── ui/                 # Componentes UI reutilizables (shadcn/ui)
│   ├── contexts/
│   │   └── AuthContext.tsx     # Contexto de autenticación
│   ├── hooks/
│   │   └── use-toast.ts        # Hook para notificaciones
│   ├── lib/
│   │   ├── data.ts             # Datos de demostración
│   │   └── utils.ts            # Utilidades y helpers
│   ├── pages/
│   │   ├── DashboardPage.tsx   # Página principal
│   │   ├── LoginPage.tsx       # Página de inicio de sesión
│   │   ├── RegisterPage.tsx    # Página de registro
│   │   ├── UsersPage.tsx       # Gestión de usuarios
│   │   ├── SubscriptionsPage.tsx # Gestión de suscripciones
│   │   ├── TicketsPage.tsx     # Mesa de ayuda
│   │   ├── ReportsPage.tsx     # Reportes y análisis
│   │   └── SettingsPage.tsx    # Configuración
│   ├── App.tsx                 # Componente principal
│   └── main.tsx                # Punto de entrada
├── index.html
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── vite.config.ts
```

## 🎯 Funcionalidades Principales

### Dashboard
- Vista general con KPIs
- Gráficos de usuarios activos
- Estadísticas de ingresos
- Actividad reciente

### Gestión de Usuarios
- Listado de usuarios con filtros
- Búsqueda avanzada
- Edición de perfiles
- Gestión de roles y permisos

### Suscripciones
- Planes disponibles
- Estado de suscripciones
- Historial de pagos
- Métricas de conversión

### Mesa de Ayuda
- Sistema de tickets
- Estados: Abierto, En progreso, Resuelto, Cerrado
- Asignación de tickets
- Historial de conversaciones

### Reportes
- Análisis de usuarios
- Métricas de ingresos
- Estadísticas de soporte
- Gráficos interactivos

## ✍️ Registro de Usuarios

El formulario de registro incluye los siguientes campos:

- **Nombre completo**
- **Teléfono** (formato argentino: +54...)
- **Correo electrónico**
- **Contraseña** (con indicador de seguridad)
- **Confirmar contraseña**

> **Nota**: Todos los usuarios registrados se crean con rol de "admin" por defecto.

## 🎨 Personalización

### Colores
Los colores del tema se pueden personalizar en `tailwind.config.ts`:

```typescript
colors: {
  primary: "...",
  secondary: "...",
  // etc.
}
```

### Logo
Para cambiar el logo, reemplaza el archivo `public/Logo-WallMapu.png` manteniendo el mismo nombre.

## 🗺️ Roadmap

- [ ] Integración con API backend
- [ ] Notificaciones en tiempo real
- [ ] Exportación de reportes a PDF/Excel
- [ ] Sistema de mensajería interna
- [ ] Módulo de facturación
- [ ] Integración con pasarelas de pago
- [ ] Panel de configuración avanzado
- [ ] Modo oscuro

## 🤝 Contribuir

Las contribuciones son bienvenidas. Por favor:

1. Haz fork del proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 💬 Soporte

Para reportar problemas o solicitar nuevas características, por favor abre un issue en el repositorio.

---

<div align="center">
  <p>Desarrollado con ❤️ por el equipo WallMapu</p>
  <p>
    <a href="#wallmapu-crm">Volver arriba ⬆️</a>
  </p>
</div>
