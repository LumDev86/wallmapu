import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BannersController } from './controllers/banners.controller';
import { BannersService } from './services/banners.service';
import { Banner } from './entities/banner.entity';
import { Shop } from '../shops/entities/shop.entity';
import { Subscription } from '../subscriptions/entities/subscription.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Banner, Shop, Subscription])],
  controllers: [BannersController],
  providers: [BannersService],
  exports: [BannersService],
})
export class BannersModule {}
