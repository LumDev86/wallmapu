import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from './entities/supplier.entity';
import { Shop } from '../shops/entities/shop.entity';
import { User } from '../users/entities/user.entity';
import { CreateSupplierDto } from './dtos/create-supplier.dto';
import { UpdateSupplierDto } from './dtos/update-supplier.dto';
import { FilterSuppliersDto } from './dtos/filter-suppliers.dto';

@Injectable()
export class SuppliersService {
  constructor(
    @InjectRepository(Supplier)
    private supplierRepository: Repository<Supplier>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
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

  async findAll(user: User, filters: FilterSuppliersDto) {
    const shop = await this.findUserShop(user);
    const { page = 1, limit = 20, search, isActive, linkedOnly } = filters;

    const qb = this.supplierRepository
      .createQueryBuilder('supplier')
      .leftJoinAndSelect('supplier.linkedShop', 'linkedShop')
      .where('supplier.shopId = :shopId', { shopId: shop.id });

    if (isActive !== undefined) {
      qb.andWhere('supplier.isActive = :isActive', { isActive });
    }

    if (linkedOnly) {
      qb.andWhere('supplier.linkedShopId IS NOT NULL');
    }

    if (search) {
      qb.andWhere(
        '(supplier.name ILIKE :search OR supplier.contactName ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const total = await qb.getCount();

    const data = await qb
      .orderBy('supplier.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: data.map((s) => ({
        ...s,
        linkedShopName: s.linkedShop?.name || null,
        linkedShop: undefined,
      })),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(user: User, id: string) {
    const shop = await this.findUserShop(user);

    const supplier = await this.supplierRepository.findOne({
      where: { id, shopId: shop.id },
      relations: ['linkedShop'],
    });

    if (!supplier) {
      throw new NotFoundException('Proveedor no encontrado');
    }

    return {
      ...supplier,
      linkedShopName: supplier.linkedShop?.name || null,
      linkedShop: undefined,
    };
  }

  async create(user: User, dto: CreateSupplierDto) {
    const shop = await this.findUserShop(user);

    if (dto.linkedShopId) {
      const linkedShop = await this.shopRepository.findOne({
        where: { id: dto.linkedShopId },
      });
      if (!linkedShop) {
        throw new BadRequestException('La tienda mayorista vinculada no existe');
      }
    }

    const supplier = this.supplierRepository.create({
      ...dto,
      shopId: shop.id,
    });

    const saved = await this.supplierRepository.save(supplier);
    return saved;
  }

  async update(user: User, id: string, dto: UpdateSupplierDto) {
    const shop = await this.findUserShop(user);

    const supplier = await this.supplierRepository.findOne({
      where: { id, shopId: shop.id },
    });

    if (!supplier) {
      throw new NotFoundException('Proveedor no encontrado');
    }

    if (dto.linkedShopId) {
      const linkedShop = await this.shopRepository.findOne({
        where: { id: dto.linkedShopId },
      });
      if (!linkedShop) {
        throw new BadRequestException('La tienda mayorista vinculada no existe');
      }
    }

    Object.assign(supplier, dto);
    return this.supplierRepository.save(supplier);
  }

  async remove(user: User, id: string) {
    const shop = await this.findUserShop(user);

    const supplier = await this.supplierRepository.findOne({
      where: { id, shopId: shop.id },
    });

    if (!supplier) {
      throw new NotFoundException('Proveedor no encontrado');
    }

    supplier.isActive = false;
    await this.supplierRepository.save(supplier);

    return { message: 'Proveedor desactivado' };
  }
}
