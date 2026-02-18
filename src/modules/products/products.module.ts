import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { StockController } from './stock.controller';
import { Product } from './entities/product.entity';
import { StockMovement } from './entities/stock-movement.entity';
import { Shop } from '../shops/entities/shop.entity';
import { Category } from '../categories/entities/category.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Product, StockMovement, Shop, Category])],
  controllers: [ProductsController, StockController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
