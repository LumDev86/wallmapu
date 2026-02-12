import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Headers de seguridad HTTP
  app.use(helmet());

  // Aumentar limite de tamano de body para imagenes base64
  app.use(require('express').json({ limit: '50mb' }));
  app.use(require('express').urlencoded({ limit: '50mb', extended: true }));

  // Configurar validacion global
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Filtro global de excepciones
  app.useGlobalFilters(new AllExceptionsFilter());

  // Habilitar CORS
  app.enableCors({
    origin: (origin, callback) => {
      const allowedOrigins = [
        'http://localhost:3000',
        'http://localhost:5173',
        'http://localhost:8081',
        'https://admin-hub-rosy.vercel.app',
        'https://wall-mapu.vercel.app',
      ];

      // Permitir requests sin origin (mobile apps, Postman, etc.)
      if (!origin) {
        return callback(null, true);
      }

      // Permitir dominios específicos o cualquier subdominio de vercel.app
      if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  // Prefijo global
  app.setGlobalPrefix('api');

  // Configuracion de Swagger - solo en desarrollo
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Pet Shops API')
      .setDescription(
        `REST API for a **pet shop marketplace platform** that connects pet owners with nearby stores through geolocation-based discovery, product browsing, and order management.\n\n` +
          `## Key Features\n` +
          `- **Geolocation search** — Find nearby pet shops by coordinates with radius filtering\n` +
          `- **Role-based access control** — Consumer, Wholesaler, and Admin roles with granular permissions\n` +
          `- **E-commerce engine** — Full cart, checkout, and order lifecycle with real-time status tracking\n` +
          `- **Subscription billing** — Tiered plans (Basic/Professional/Premium) integrated with MercadoPago\n` +
          `- **Admin CRM** — Analytics dashboard, support tickets, promotional banners, and report generation\n\n` +
          `## Tech Stack\n` +
          `| Layer | Technology |\n` +
          `|-------|------------|\n` +
          `| Framework | NestJS 10 + TypeScript |\n` +
          `| Database | PostgreSQL + TypeORM |\n` +
          `| Cache | Redis (via ioredis) |\n` +
          `| Payments | MercadoPago SDK |\n` +
          `| Storage | Cloudinary |\n` +
          `| Auth | JWT + Passport |\n` +
          `| Scheduling | @nestjs/schedule (CRON jobs) |\n\n` +
          `## Authorization\n` +
          `Most endpoints require a valid JWT. Click the **Authorize** button above, then enter your token as:\n\n` +
          `\`Bearer <your_token>\``,
      )
      .setVersion('1.0.0')
      .setContact(
        'Lucas Segovia',
        'https://github.com/LumDev86',
        'lms.segovia86@gmail.com',
      )
      .setExternalDoc('GitHub Repository', 'https://github.com/LumDev86/petshops-api')
      // --- Authentication & Users ---
      .addTag('Auth', 'Registration, login, password recovery, and email verification. Issues JWT tokens used to authenticate all protected endpoints.')
      .addTag('Users', 'Profile management, role-based data access, and avatar uploads. Supports Consumer, Wholesaler, and Admin roles with different permission levels.')
      // --- Shop Marketplace ---
      .addTag('Shops', 'Pet shop CRUD operations, geolocation-based search with radius filtering, image galleries, and open/closed status calculated in real time using Argentina timezone.')
      .addTag('Products', 'Product catalog management for wholesalers. Supports image uploads via Cloudinary, stock tracking, and category-based filtering.')
      .addTag('Categories', 'Product category taxonomy. Used to organize and filter the product catalog across all shops.')
      // --- Commerce ---
      .addTag('Cart', 'Shopping cart management with add, update quantity, and remove operations. Cart is scoped per user and validated against product availability.')
      .addTag('Orders', 'Order lifecycle from checkout to delivery. Includes status transitions (pending, confirmed, shipped, delivered, cancelled) and order history.')
      .addTag('Reviews', 'Customer review system for shops. Supports star ratings, text reviews, and aggregated score calculations.')
      // --- Subscriptions & Billing ---
      .addTag('Subscriptions', 'Tiered subscription plans (Basic, Professional, Premium) for wholesalers. Handles MercadoPago payment integration, auto-expiration via CRON jobs, and plan upgrades.')
      // --- Administration & Insights ---
      .addTag('Banners', 'Promotional banner management for the admin panel. Controls visibility, ordering, and targeting of marketing content displayed to consumers.')
      .addTag('Tickets', 'Support ticket system. Users can submit issues and admins can track, respond, and resolve them through a structured workflow.')
      .addTag('Analytics', 'Platform-wide metrics and KPIs for the admin dashboard. Includes user growth, order volume, revenue trends, and shop performance data.')
      .addTag('Reports', 'Exportable report generation for administrators. Produces structured data summaries for business intelligence and decision-making.')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      customSiteTitle: 'Pet Shops API — Documentation',
      swaggerOptions: {
        persistAuthorization: true,
        operationsSorter: 'method',
        docExpansion: 'list',
        filter: true,
        defaultModelsExpandDepth: 1,
      },
    });
  }

  const port = process.env.PORT || 3001;
  await app.listen(port);

  console.log(`Server running on http://localhost:${port}/api`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`Swagger docs available at http://localhost:${port}/api/docs`);
  }
}
bootstrap();
