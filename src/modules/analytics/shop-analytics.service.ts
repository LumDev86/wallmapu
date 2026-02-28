import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order, OrderStatus, FulfillmentStatus } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { Review } from '../reviews/entities/review.entity';
import { Shop } from '../shops/entities/shop.entity';
import { User } from '../users/entities/user.entity';
import { StockMovement } from '../products/entities/stock-movement.entity';
import { PurchaseOrder, PurchaseOrderStatus } from '../purchase-orders/entities/purchase-order.entity';
import { RedisService } from '../../common/redis/redis.service';

@Injectable()
export class ShopAnalyticsService {
  private readonly logger = new Logger(ShopAnalyticsService.name);

  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(Review)
    private reviewRepository: Repository<Review>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(StockMovement)
    private stockMovementRepository: Repository<StockMovement>,
    @InjectRepository(PurchaseOrder)
    private purchaseOrderRepository: Repository<PurchaseOrder>,
    private redisService: RedisService,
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

  private readonly PAID_STATUSES = [OrderStatus.PAID, OrderStatus.PENDING_WHATSAPP];

  async getDashboard(user: User) {
    const shop = await this.findUserShop(user);

    const cacheKey = `shop-analytics:dashboard:${shop.id}`;
    const cached = await this.redisService.getJSON<any>(cacheKey);
    if (cached) return cached;

    // Revenue total
    const revenueResult = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .select('COALESCE(SUM(item.subtotal), 0)', 'total')
      .where('item.shopId = :shopId', { shopId: shop.id })
      .andWhere('order.status IN (:...statuses)', { statuses: this.PAID_STATUSES })
      .getRawOne();

    // Pedidos nuevos que requieren confirmación
    const pendingOrders = await this.orderRepository
      .createQueryBuilder('order')
      .innerJoin('order.items', 'item', 'item.shopId = :shopId', { shopId: shop.id })
      .where('order.fulfillmentStatus = :status', { status: 'pending' })
      .getCount();

    // Productos activos
    const activeProducts = await this.productRepository.count({
      where: { shopId: shop.id, isActive: true },
    });

    // Rating promedio
    const ratingResult = await this.reviewRepository
      .createQueryBuilder('review')
      .select('COALESCE(AVG(review.rating), 0)', 'avg')
      .addSelect('COUNT(*)', 'count')
      .where('review.shopId = :shopId', { shopId: shop.id })
      .getRawOne();

    // Total de órdenes
    const totalOrders = await this.orderRepository
      .createQueryBuilder('order')
      .innerJoin('order.items', 'item', 'item.shopId = :shopId', { shopId: shop.id })
      .getCount();

    const result = {
      revenue: parseFloat(revenueResult?.total || '0'),
      pendingOrders,
      activeProducts,
      avgRating: parseFloat(parseFloat(ratingResult?.avg || '0').toFixed(1)),
      totalReviews: parseInt(ratingResult?.count || '0'),
      totalOrders,
      clickCount: shop.clickCount || 0,
    };

    await this.redisService.setJSON(cacheKey, result, 300); // 5 min
    return result;
  }

  async getRevenueTrend(user: User, days: number = 30, groupBy: string = 'daily') {
    const shop = await this.findUserShop(user);

    const cacheKey = `shop-analytics:revenue-trend:${shop.id}:${days}:${groupBy}`;
    const cached = await this.redisService.getJSON<any>(cacheKey);
    if (cached) return cached;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    let dateExpr: string;
    if (groupBy === 'weekly') {
      dateExpr = "DATE_TRUNC('week', order.createdAt AT TIME ZONE 'America/Argentina/Buenos_Aires')";
    } else if (groupBy === 'monthly') {
      dateExpr = "DATE_TRUNC('month', order.createdAt AT TIME ZONE 'America/Argentina/Buenos_Aires')";
    } else {
      dateExpr = "DATE(order.createdAt AT TIME ZONE 'America/Argentina/Buenos_Aires')";
    }

    const trend = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .select(dateExpr, 'date')
      .addSelect('COALESCE(SUM(item.subtotal), 0)', 'revenue')
      .addSelect('COUNT(DISTINCT order.id)', 'orders')
      .where('item.shopId = :shopId', { shopId: shop.id })
      .andWhere('order.status IN (:...statuses)', { statuses: this.PAID_STATUSES })
      .andWhere('order.createdAt >= :startDate', { startDate })
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany();

    const result = {
      period: `${days} days`,
      groupBy,
      data: trend.map((t) => ({
        date: t.date,
        revenue: parseFloat(t.revenue),
        orders: parseInt(t.orders),
      })),
    };

    await this.redisService.setJSON(cacheKey, result, 300);
    return result;
  }

  async getTopProducts(user: User, limit: number = 10) {
    const shop = await this.findUserShop(user);

    const cacheKey = `shop-analytics:top-products:${shop.id}:${limit}`;
    const cached = await this.redisService.getJSON<any>(cacheKey);
    if (cached) return cached;

    const topItems = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .select('item.productId', 'productId')
      .addSelect('item.productName', 'productName')
      .addSelect('COALESCE(SUM(item.subtotal), 0)', 'revenue')
      .addSelect('COALESCE(SUM(item.quantity), 0)', 'unitsSold')
      .where('item.shopId = :shopId', { shopId: shop.id })
      .andWhere('order.status IN (:...statuses)', { statuses: this.PAID_STATUSES })
      .groupBy('item.productId')
      .addGroupBy('item.productName')
      .orderBy('revenue', 'DESC')
      .limit(limit)
      .getRawMany();

    // Enrich with current product info
    const productIds = topItems.map((t) => t.productId);
    const products =
      productIds.length > 0
        ? await this.productRepository
            .createQueryBuilder('product')
            .where('product.id IN (:...ids)', { ids: productIds })
            .getMany()
        : [];

    const productMap = new Map(products.map((p) => [p.id, p]));

    const result = topItems.map((t) => {
      const product = productMap.get(t.productId);
      return {
        productId: t.productId,
        productName: t.productName,
        revenue: parseFloat(t.revenue),
        unitsSold: parseInt(t.unitsSold),
        currentStock: product?.stock ?? null,
        image: product?.images?.[0] ?? null,
        isActive: product?.isActive ?? null,
      };
    });

    await this.redisService.setJSON(cacheKey, result, 300);
    return result;
  }

  // ─── CRM Analytics ─────────────────────────────────────────────────

  async getStockMovements(
    user: User,
    filters: {
      type?: string;
      productId?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const shop = await this.findUserShop(user);
    const { page = 1, limit = 20, type, productId, from, to } = filters;

    const qb = this.stockMovementRepository
      .createQueryBuilder('sm')
      .leftJoin('sm.product', 'product')
      .addSelect(['product.name', 'product.images'])
      .where('sm.shopId = :shopId', { shopId: shop.id });

    if (type) {
      qb.andWhere('sm.type = :type', { type });
    }
    if (productId) {
      qb.andWhere('sm.productId = :productId', { productId });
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
      data: data.map((sm) => ({
        ...sm,
        productName: sm.product?.name || null,
        productImage: sm.product?.images?.[0] || null,
        product: undefined,
      })),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPurchaseVsSales(user: User, months: number = 6) {
    const shop = await this.findUserShop(user);

    const cacheKey = `shop-analytics:purchase-vs-sales:${shop.id}:${months}`;
    const cached = await this.redisService.getJSON<any>(cacheKey);
    if (cached) return cached;

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    // Monthly sales
    const salesTrend = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .select("DATE_TRUNC('month', order.createdAt AT TIME ZONE 'America/Argentina/Buenos_Aires')", 'month')
      .addSelect('COALESCE(SUM(item.subtotal), 0)', 'total')
      .where('item.shopId = :shopId', { shopId: shop.id })
      .andWhere('order.status IN (:...statuses)', { statuses: this.PAID_STATUSES })
      .andWhere('order.fulfillmentStatus = :delivered', { delivered: FulfillmentStatus.DELIVERED })
      .andWhere('order.createdAt >= :startDate', { startDate })
      .groupBy('month')
      .orderBy('month', 'ASC')
      .getRawMany();

    // Monthly purchases
    const purchasesTrend = await this.purchaseOrderRepository
      .createQueryBuilder('po')
      .select("DATE_TRUNC('month', po.createdAt AT TIME ZONE 'America/Argentina/Buenos_Aires')", 'month')
      .addSelect('COALESCE(SUM(po.totalAmount), 0)', 'total')
      .where('po.shopId = :shopId', { shopId: shop.id })
      .andWhere('po.status = :status', { status: PurchaseOrderStatus.RECEIVED })
      .andWhere('po.createdAt >= :startDate', { startDate })
      .groupBy('month')
      .orderBy('month', 'ASC')
      .getRawMany();

    // Merge into a single timeline
    const monthMap = new Map<string, { sales: number; purchases: number }>();

    for (const s of salesTrend) {
      const key = new Date(s.month).toISOString().slice(0, 7);
      const entry = monthMap.get(key) || { sales: 0, purchases: 0 };
      entry.sales = parseFloat(s.total);
      monthMap.set(key, entry);
    }

    for (const p of purchasesTrend) {
      const key = new Date(p.month).toISOString().slice(0, 7);
      const entry = monthMap.get(key) || { sales: 0, purchases: 0 };
      entry.purchases = parseFloat(p.total);
      monthMap.set(key, entry);
    }

    const data = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, vals]) => ({
        month,
        sales: vals.sales,
        purchases: vals.purchases,
        balance: vals.sales - vals.purchases,
      }));

    const result = { months, data };
    await this.redisService.setJSON(cacheKey, result, 300);
    return result;
  }

  async getAccountsSummary(
    user: User,
    from?: string,
    to?: string,
  ) {
    const shop = await this.findUserShop(user);

    // Default: current month
    const now = new Date();
    const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const defaultTo = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();
    const dateFrom = from || defaultFrom;
    const dateTo = to || defaultTo;

    // Total Sales (delivered orders in range)
    const salesResult = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .select('COALESCE(SUM(item.subtotal), 0)', 'total')
      .addSelect('COUNT(DISTINCT order.id)', 'count')
      .where('item.shopId = :shopId', { shopId: shop.id })
      .andWhere('order.status IN (:...statuses)', { statuses: this.PAID_STATUSES })
      .andWhere('order.fulfillmentStatus = :delivered', { delivered: FulfillmentStatus.DELIVERED })
      .andWhere('order.createdAt >= :from', { from: dateFrom })
      .andWhere('order.createdAt <= :to', { to: dateTo })
      .getRawOne();

    // Total Purchases (received POs in range)
    const purchasesResult = await this.purchaseOrderRepository
      .createQueryBuilder('po')
      .select('COALESCE(SUM(po.totalAmount), 0)', 'total')
      .addSelect('COUNT(*)', 'count')
      .where('po.shopId = :shopId', { shopId: shop.id })
      .andWhere('po.status = :status', { status: PurchaseOrderStatus.RECEIVED })
      .andWhere('po.createdAt >= :from', { from: dateFrom })
      .andWhere('po.createdAt <= :to', { to: dateTo })
      .getRawOne();

    const totalSales = parseFloat(salesResult?.total || '0');
    const totalPurchases = parseFloat(purchasesResult?.total || '0');

    return {
      totalSales,
      totalPurchases,
      balance: totalSales - totalPurchases,
      salesCount: parseInt(salesResult?.count || '0'),
      purchasesCount: parseInt(purchasesResult?.count || '0'),
      period: { from: dateFrom, to: dateTo },
    };
  }

  async getLowStockProducts(user: User, threshold: number = 5) {
    const shop = await this.findUserShop(user);

    const cacheKey = `shop-analytics:low-stock:${shop.id}:${threshold}`;
    const cached = await this.redisService.getJSON<any>(cacheKey);
    if (cached) return cached;

    const products = await this.productRepository
      .createQueryBuilder('product')
      .select([
        'product.id',
        'product.name',
        'product.stock',
        'product.stockMinimum',
        'product.images',
        'product.sku',
        'product.isActive',
      ])
      .where('product.shopId = :shopId', { shopId: shop.id })
      .andWhere('product.isActive = true')
      .andWhere('(product.stock < COALESCE(product."stockMinimum", :threshold))')
      .setParameter('threshold', threshold)
      .orderBy('product.stock', 'ASC')
      .getMany();

    const result = products.map((p) => ({
      id: p.id,
      name: p.name,
      stock: p.stock,
      stockMinimum: p.stockMinimum ?? threshold,
      sku: p.sku,
      image: p.images?.[0] || null,
    }));

    await this.redisService.setJSON(cacheKey, result, 300);
    return result;
  }
}
