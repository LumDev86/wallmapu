import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { PurchaseOrder, PurchaseOrderStatus } from './entities/purchase-order.entity';
import { PurchaseOrderItem } from './entities/purchase-order-item.entity';
import { Supplier } from '../suppliers/entities/supplier.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement, StockMovementType } from '../products/entities/stock-movement.entity';
import { Shop } from '../shops/entities/shop.entity';
import { User } from '../users/entities/user.entity';
import { CreatePurchaseOrderDto } from './dtos/create-purchase-order.dto';
import { UpdatePurchaseOrderDto } from './dtos/update-purchase-order.dto';
import { ReceivePurchaseOrderDto } from './dtos/receive-purchase-order.dto';
import { FilterPurchaseOrdersDto } from './dtos/filter-purchase-orders.dto';

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private poRepository: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem)
    private poItemRepository: Repository<PurchaseOrderItem>,
    @InjectRepository(Supplier)
    private supplierRepository: Repository<Supplier>,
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

  private async generateOrderNumber(): Promise<string> {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `PO-${dateStr}-`;

    const lastPO = await this.poRepository
      .createQueryBuilder('po')
      .where('po.orderNumber LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('po.orderNumber', 'DESC')
      .getOne();

    let seq = 1;
    if (lastPO) {
      const lastSeq = parseInt(lastPO.orderNumber.split('-').pop() || '0', 10);
      seq = lastSeq + 1;
    }

    return `${prefix}${String(seq).padStart(3, '0')}`;
  }

  async findAll(user: User, filters: FilterPurchaseOrdersDto) {
    const shop = await this.findUserShop(user);
    const { page = 1, limit = 20, status, supplierId, from, to } = filters;

    const qb = this.poRepository
      .createQueryBuilder('po')
      .leftJoinAndSelect('po.supplier', 'supplier')
      .leftJoinAndSelect('po.items', 'items')
      .where('po.shopId = :shopId', { shopId: shop.id });

    if (status) {
      qb.andWhere('po.status = :status', { status });
    }
    if (supplierId) {
      qb.andWhere('po.supplierId = :supplierId', { supplierId });
    }
    if (from) {
      qb.andWhere('po.createdAt >= :from', { from });
    }
    if (to) {
      qb.andWhere('po.createdAt <= :to', { to });
    }

    const total = await qb.getCount();

    const data = await qb
      .orderBy('po.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: data.map((po) => ({
        ...po,
        totalAmount: Number(po.totalAmount),
        supplierName: po.supplier?.name || null,
        items: po.items?.map((item) => ({
          ...item,
          unitCost: Number(item.unitCost),
          subtotal: Number(item.subtotal),
        })),
      })),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(user: User, id: string) {
    const shop = await this.findUserShop(user);

    const po = await this.poRepository.findOne({
      where: { id, shopId: shop.id },
      relations: ['supplier', 'items'],
    });

    if (!po) {
      throw new NotFoundException('Orden de compra no encontrada');
    }

    return {
      ...po,
      totalAmount: Number(po.totalAmount),
      supplierName: po.supplier?.name || null,
      items: po.items?.map((item) => ({
        ...item,
        unitCost: Number(item.unitCost),
        subtotal: Number(item.subtotal),
      })),
    };
  }

  async create(user: User, dto: CreatePurchaseOrderDto) {
    const shop = await this.findUserShop(user);

    const supplier = await this.supplierRepository.findOne({
      where: { id: dto.supplierId, shopId: shop.id },
    });
    if (!supplier) {
      throw new NotFoundException('Proveedor no encontrado');
    }

    if (dto.items.length === 0) {
      throw new BadRequestException('La orden debe tener al menos un item');
    }

    const orderNumber = await this.generateOrderNumber();

    const totalAmount = dto.items.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0,
    );

    const po = this.poRepository.create({
      shopId: shop.id,
      supplierId: dto.supplierId,
      orderNumber,
      notes: dto.notes || null,
      totalAmount,
      status: PurchaseOrderStatus.DRAFT,
    });

    const savedPO = await this.poRepository.save(po);

    const items = dto.items.map((item) =>
      this.poItemRepository.create({
        purchaseOrderId: savedPO.id,
        productId: item.productId || null,
        productName: item.productName,
        quantity: item.quantity,
        unitCost: item.unitCost,
        subtotal: item.quantity * item.unitCost,
        receivedQuantity: 0,
      }),
    );

    await this.poItemRepository.save(items);

    return this.findOne(user, savedPO.id);
  }

  async update(user: User, id: string, dto: UpdatePurchaseOrderDto) {
    const shop = await this.findUserShop(user);

    const po = await this.poRepository.findOne({
      where: { id, shopId: shop.id },
    });

    if (!po) {
      throw new NotFoundException('Orden de compra no encontrada');
    }

    if (po.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException('Solo se pueden editar órdenes en estado borrador');
    }

    if (dto.supplierId) {
      const supplier = await this.supplierRepository.findOne({
        where: { id: dto.supplierId, shopId: shop.id },
      });
      if (!supplier) {
        throw new NotFoundException('Proveedor no encontrado');
      }
    }

    Object.assign(po, dto);
    await this.poRepository.save(po);

    return this.findOne(user, id);
  }

  async send(user: User, id: string) {
    const shop = await this.findUserShop(user);

    const po = await this.poRepository.findOne({
      where: { id, shopId: shop.id },
    });

    if (!po) {
      throw new NotFoundException('Orden de compra no encontrada');
    }

    if (po.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException('Solo se pueden enviar órdenes en estado borrador');
    }

    po.status = PurchaseOrderStatus.SENT;
    await this.poRepository.save(po);

    return { message: 'Orden de compra enviada', orderId: po.id, status: po.status };
  }

  async receive(user: User, id: string, dto: ReceivePurchaseOrderDto) {
    const shop = await this.findUserShop(user);

    const po = await this.poRepository.findOne({
      where: { id, shopId: shop.id },
      relations: ['items'],
    });

    if (!po) {
      throw new NotFoundException('Orden de compra no encontrada');
    }

    if (![PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIALLY_RECEIVED].includes(po.status)) {
      throw new BadRequestException('Solo se pueden recibir órdenes enviadas o parcialmente recibidas');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const receiveItem of dto.items) {
        const poItem = po.items.find((i) => i.id === receiveItem.itemId);
        if (!poItem) {
          throw new BadRequestException(`Item ${receiveItem.itemId} no encontrado en la orden`);
        }

        const newReceivedQty = poItem.receivedQuantity + receiveItem.receivedQuantity;
        if (newReceivedQty > poItem.quantity) {
          throw new BadRequestException(
            `La cantidad recibida para "${poItem.productName}" (${newReceivedQty}) excede la cantidad pedida (${poItem.quantity})`,
          );
        }

        // Update received quantity
        await queryRunner.manager.update(PurchaseOrderItem, poItem.id, {
          receivedQuantity: newReceivedQty,
        });

        // If the item has a linked product, increase stock
        if (poItem.productId && receiveItem.receivedQuantity > 0) {
          await queryRunner.manager
            .createQueryBuilder()
            .update(Product)
            .set({ stock: () => `stock + ${receiveItem.receivedQuantity}` })
            .where('id = :id', { id: poItem.productId })
            .execute();

          const product = await queryRunner.manager.findOne(Product, { where: { id: poItem.productId } });
          const newStock = product?.stock ?? 0;
          const previousStock = newStock - receiveItem.receivedQuantity;

          await queryRunner.manager.save(StockMovement, {
            productId: poItem.productId,
            shopId: shop.id,
            type: StockMovementType.PURCHASE_RECEIVE,
            quantity: receiveItem.receivedQuantity,
            previousStock,
            newStock,
            referenceType: 'purchase_order',
            referenceId: po.id,
            notes: `Recepción - OC ${po.orderNumber}`,
          });
        }
      }

      // Reload items to check if all received
      const updatedItems = await queryRunner.manager.find(PurchaseOrderItem, {
        where: { purchaseOrderId: po.id },
      });

      const allFullyReceived = updatedItems.every((i) => i.receivedQuantity >= i.quantity);
      const newStatus = allFullyReceived
        ? PurchaseOrderStatus.RECEIVED
        : PurchaseOrderStatus.PARTIALLY_RECEIVED;

      await queryRunner.manager.update(PurchaseOrder, po.id, { status: newStatus });

      await queryRunner.commitTransaction();

      return {
        message: allFullyReceived ? 'Orden completamente recibida' : 'Recepción parcial registrada',
        orderId: po.id,
        status: newStatus,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async cancel(user: User, id: string) {
    const shop = await this.findUserShop(user);

    const po = await this.poRepository.findOne({
      where: { id, shopId: shop.id },
    });

    if (!po) {
      throw new NotFoundException('Orden de compra no encontrada');
    }

    if (![PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.SENT].includes(po.status)) {
      throw new BadRequestException('Solo se pueden cancelar órdenes en borrador o enviadas');
    }

    po.status = PurchaseOrderStatus.CANCELLED;
    await this.poRepository.save(po);

    return { message: 'Orden de compra cancelada', orderId: po.id, status: po.status };
  }
}
