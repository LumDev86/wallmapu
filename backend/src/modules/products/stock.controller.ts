import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Product } from './entities/product.entity';
import { StockMovement, StockMovementType } from './entities/stock-movement.entity';
import { Shop } from '../shops/entities/shop.entity';
import { StockAdjustDto } from './dtos/stock-adjust.dto';
import { FilterStockMovementsDto } from './dtos/filter-stock-movements.dto';

@ApiTags('Stock')
@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RETAILER, UserRole.WHOLESALER)
@ApiBearerAuth('JWT-auth')
export class StockController {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(StockMovement)
    private stockMovementRepository: Repository<StockMovement>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    private dataSource: DataSource,
  ) {}

  private async findUserShop(user: User): Promise<Shop> {
    const shop = await this.shopRepository.findOne({
      where: { owner: { id: user.id } },
    });
    if (!shop) {
      throw new NotFoundException('No tienes una tienda registrada');
    }
    return shop;
  }

  @Get(':id/stock-movements')
  @ApiOperation({ summary: 'Historial de movimientos de stock de un producto' })
  @ApiResponse({ status: 200, description: 'Movimientos de stock' })
  async getStockMovements(
    @CurrentUser() user: User,
    @Param('id') productId: string,
    @Query() filters: FilterStockMovementsDto,
  ) {
    const shop = await this.findUserShop(user);

    const product = await this.productRepository.findOne({
      where: { id: productId, shopId: shop.id },
    });
    if (!product) {
      throw new NotFoundException('Producto no encontrado en tu tienda');
    }

    const { page = 1, limit = 20, type, from, to } = filters;

    const qb = this.stockMovementRepository
      .createQueryBuilder('sm')
      .where('sm.productId = :productId', { productId })
      .andWhere('sm.shopId = :shopId', { shopId: shop.id });

    if (type) {
      qb.andWhere('sm.type = :type', { type });
    }
    if (from) {
      qb.andWhere('sm.createdAt >= :from', { from });
    }
    if (to) {
      qb.andWhere('sm.createdAt <= :to', { to });
    }

    const total = await qb.getCount();

    const data = await qb
      .orderBy('sm.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  @Post(':id/stock-adjust')
  @ApiOperation({ summary: 'Ajuste manual de stock' })
  @ApiResponse({ status: 201, description: 'Stock ajustado' })
  async adjustStock(
    @CurrentUser() user: User,
    @Param('id') productId: string,
    @Body() dto: StockAdjustDto,
  ) {
    const shop = await this.findUserShop(user);

    const product = await this.productRepository.findOne({
      where: { id: productId, shopId: shop.id },
    });
    if (!product) {
      throw new NotFoundException('Producto no encontrado en tu tienda');
    }

    const previousStock = product.stock;
    const newStock = previousStock + dto.quantity;

    if (newStock < 0) {
      throw new ForbiddenException(
        `El ajuste resultaría en stock negativo (${newStock}). Stock actual: ${previousStock}`,
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager
        .createQueryBuilder()
        .update(Product)
        .set({ stock: newStock })
        .where('id = :id', { id: productId })
        .execute();

      await queryRunner.manager.save(StockMovement, {
        productId,
        shopId: shop.id,
        type: StockMovementType.MANUAL_ADJUSTMENT,
        quantity: dto.quantity,
        previousStock,
        newStock,
        referenceType: 'manual',
        referenceId: null,
        notes: dto.notes || null,
      });

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    return {
      message: 'Stock ajustado correctamente',
      productId,
      previousStock,
      adjustment: dto.quantity,
      newStock,
    };
  }
}
