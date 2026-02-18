import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ShopAnalyticsController } from './shop-analytics.controller';
import { ShopAnalyticsService } from './shop-analytics.service';
import { User } from '../users/entities/user.entity';
import { Subscription } from '../subscriptions/entities/subscription.entity';
import { Shop } from '../shops/entities/shop.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { Review } from '../reviews/entities/review.entity';
import { StockMovement } from '../products/entities/stock-movement.entity';
import { PurchaseOrder } from '../purchase-orders/entities/purchase-order.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Subscription,
      Shop,
      Order,
      OrderItem,
      Product,
      Review,
      StockMovement,
      PurchaseOrder,
    ]),
  ],
  controllers: [AnalyticsController, ShopAnalyticsController],
  providers: [AnalyticsService, ShopAnalyticsService],
  exports: [AnalyticsService, ShopAnalyticsService],
})
export class AnalyticsModule {}
