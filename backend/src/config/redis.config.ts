// src/config/redis.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('redis', () => {
  if (!process.env.REDIS_PASSWORD || !process.env.REDIS_HOST) {
    console.warn('⚠️  REDIS_PASSWORD o REDIS_HOST no configurados. Usando localhost por defecto.');
  }

  return {
    username: process.env.REDIS_USERNAME || 'default',
    password: process.env.REDIS_PASSWORD || '',
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
    },
    ttl: parseInt(process.env.REDIS_TTL || '3600', 10), // 1 hora
  };
});