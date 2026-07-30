import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { User } from './entities/user.entity';
import { Pet } from './entities/pet.entity';
import { UpdateProfileDto } from './dtos/update-profile.dto';
import { FilterUsersCrmDto } from './dtos/filter-users-crm.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Pet)
    private readonly petRepository: Repository<Pet>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Obtener perfil completo del usuario
   */
  async getProfile(userId: string): Promise<Partial<User>> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['pets'],
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    // Crear una copia sin campos sensibles
    const { password, passwordResetToken, emailVerificationToken, ...safeUser } = user;

    return safeUser;
  }

  /**
   * Actualizar perfil del usuario
   */
  async updateProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
  ): Promise<Partial<User>> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['pets'],
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    // Actualizar campos básicos del perfil
    if (updateProfileDto.birthDate !== undefined) {
      user.birthDate = new Date(updateProfileDto.birthDate);
    }
    if (updateProfileDto.gender !== undefined) {
      user.gender = updateProfileDto.gender;
    }
    if (updateProfileDto.barrio !== undefined) {
      user.barrio = updateProfileDto.barrio;
    }
    if (updateProfileDto.hasDogs !== undefined) {
      user.hasDogs = updateProfileDto.hasDogs;
    }
    if (updateProfileDto.hasCats !== undefined) {
      user.hasCats = updateProfileDto.hasCats;
    }
    if (updateProfileDto.hasOtherPets !== undefined) {
      user.hasOtherPets = updateProfileDto.hasOtherPets;
    }
    if (updateProfileDto.name !== undefined) {
      user.name = updateProfileDto.name;
    }
    if (updateProfileDto.phone !== undefined) {
      user.phone = updateProfileDto.phone;
    }
    if (updateProfileDto.photo !== undefined) {
      user.photo = updateProfileDto.photo;
    }
    if (updateProfileDto.latitude !== undefined) {
      user.latitude = updateProfileDto.latitude;
    }
    if (updateProfileDto.longitude !== undefined) {
      user.longitude = updateProfileDto.longitude;
    }

    // Guardar cambios en el usuario
    await this.userRepository.save(user);

    // Manejar mascotas: eliminar las existentes y crear las nuevas
    if (updateProfileDto.pets !== undefined) {
      // Eliminar mascotas existentes
      if (user.pets && user.pets.length > 0) {
        await this.petRepository.remove(user.pets);
      }

      // Crear nuevas mascotas
      if (updateProfileDto.pets.length > 0) {
        const newPets = updateProfileDto.pets.map((petDto) => {
          const pet = new Pet();
          pet.userId = userId;
          pet.type = petDto.type;
          pet.name = petDto.name;
          if (petDto.breed) {
            pet.breed = petDto.breed;
          }
          if (petDto.age) {
            pet.age = petDto.age;
          }
          return pet;
        });

        await this.petRepository.save(newPets);
      }
    }

    // Obtener usuario actualizado con mascotas
    const updatedUser = await this.getProfile(userId);

    return updatedUser;
  }

  /**
   * Obtener usuarios con filtros para CRM
   */
  async getUsersForCrm(filters: FilterUsersCrmDto) {
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const skip = (page - 1) * limit;

    const query = this.userRepository.createQueryBuilder('user');

    // Filtro de búsqueda
    if (filters.search) {
      query.andWhere(
        '(LOWER(user.name) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search) OR user.phone LIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    // Filtro por rol
    if (filters.role) {
      query.andWhere('user.role = :role', { role: filters.role });
    }

    // Filtro por provincia
    if (filters.province) {
      query.andWhere('user.province = :province', { province: filters.province });
    }

    // Filtro por estado
    if (filters.status && filters.status !== 'all') {
      const isActive = filters.status === 'active';
      query.andWhere('user.isActive = :isActive', { isActive });
    }

    // Contar total
    const total = await query.getCount();

    // Aplicar paginación y ordenar
    query
      .skip(skip)
      .take(limit)
      .orderBy('user.createdAt', 'DESC');

    const users = await query.getMany();

    // Remover campos sensibles
    const safeUsers = users.map(user => {
      const { password, passwordResetToken, emailVerificationToken, ...safeUser } = user;
      return safeUser;
    });

    const totalPages = Math.ceil(total / limit);

    return {
      data: safeUsers,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }


  /**
   * Eliminar usuario (Solo Admin)
   */
  async deleteUser(userId: string): Promise<{ message: string }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['pets', 'shops'],
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    // Helper: ejecuta DELETE ignorando errores de tabla/columna inexistente
    const safeDelete = async (qr: typeof queryRunner, sql: string, params: any[]) => {
      try {
        await qr.query('SAVEPOINT safe_del');
        await qr.query(sql, params);
        await qr.query('RELEASE SAVEPOINT safe_del');
      } catch (e) {
        await qr.query('ROLLBACK TO SAVEPOINT safe_del');
      }
    };

    try {
      // 1. Eliminar tiendas del usuario en cascada
      if (user.shops && user.shops.length > 0) {
        for (const shop of user.shops) {
          await safeDelete(queryRunner, `DELETE FROM reviews WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM stock_movements WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM order_items WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM orders WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM banners WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM subscriptions WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM purchase_order_items WHERE "purchaseOrderId" IN (SELECT id FROM purchase_orders WHERE "shopId" = $1)`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM purchase_orders WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM suppliers WHERE "shopId" = $1`, [shop.id]);
          await safeDelete(queryRunner, `DELETE FROM products WHERE "shopId" = $1`, [shop.id]);
          await queryRunner.query(`DELETE FROM shops WHERE id = $1`, [shop.id]);
        }
      }

      // 2. Eliminar subscriptions del usuario
      await safeDelete(queryRunner, `DELETE FROM subscriptions WHERE "userId" = $1`, [userId]);

      // 3. Eliminar ordenes del usuario
      await safeDelete(queryRunner, `DELETE FROM order_items WHERE "orderId" IN (SELECT id FROM orders WHERE "userId" = $1)`, [userId]);
      await safeDelete(queryRunner, `DELETE FROM orders WHERE "userId" = $1`, [userId]);

      // 4. Eliminar mascotas (tabla real: user_pets)
      await safeDelete(queryRunner, `DELETE FROM user_pets WHERE "userId" = $1`, [userId]);

      // 5. Eliminar banners creados por el usuario
      await safeDelete(queryRunner, `DELETE FROM banners WHERE "userId" = $1`, [userId]);

      // 6. Eliminar tickets del usuario
      await safeDelete(queryRunner, `DELETE FROM ticket_messages WHERE "ticketId" IN (SELECT id FROM tickets WHERE "userId" = $1)`, [userId]);
      await safeDelete(queryRunner, `DELETE FROM tickets WHERE "userId" = $1`, [userId]);

      // 7. Eliminar cart items (cart_items no tiene userId, va por carts)
      await safeDelete(queryRunner, `DELETE FROM cart_items WHERE "cartId" IN (SELECT id FROM carts WHERE "userId" = $1)`, [userId]);
      await safeDelete(queryRunner, `DELETE FROM carts WHERE "userId" = $1`, [userId]);

      // 8. Finalmente eliminar el usuario
      await queryRunner.query(`DELETE FROM users WHERE id = $1`, [userId]);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    return {
      message: 'Usuario eliminado exitosamente',
    };
  }
}
