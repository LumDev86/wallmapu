import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { User } from '../users/entities/user.entity';
import { Shop } from '../shops/entities/shop.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../products/entities/stock-movement.entity';
import { CartModule } from '../cart/cart.module';
import { MercadoPagoService } from '../../common/services/mercadopago.service';
import { PushNotificationService } from '../../common/services/push-notification.service';
import { MailModule } from 'src/mail/mail.module';
import { RedisModule } from '../../common/redis/redis.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem, User, Shop, Product, StockMovement]),
    CartModule,
    MailModule,
    RedisModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService, MercadoPagoService, PushNotificationService],
  exports: [OrdersService],
})
export class OrdersModule {}
