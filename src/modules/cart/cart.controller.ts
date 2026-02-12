import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { AddToCartDto } from './dtos/add-to-cart.dto';
import { UpdateCartItemDto } from './dtos/update-cart-item.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@ApiTags('Cart')
@Controller('cart')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener el carrito del usuario autenticado | Get the authenticated user\'s cart' })
  @ApiResponse({ status: 200, description: 'Carrito obtenido exitosamente | Cart retrieved successfully' })
  getCart(@CurrentUser() user: User) {
    return this.cartService.getCart(user);
  }

  @Post('items')
  @ApiOperation({ summary: 'Agregar producto al carrito | Add product to cart' })
  @ApiResponse({ status: 201, description: 'Producto agregado al carrito | Product added to cart' })
  @ApiResponse({ status: 400, description: 'Stock insuficiente | Insufficient stock' })
  @ApiResponse({ status: 404, description: 'Producto no encontrado | Product not found' })
  addToCart(@CurrentUser() user: User, @Body() addToCartDto: AddToCartDto) {
    return this.cartService.addToCart(user, addToCartDto);
  }

  @Patch('items/:itemId')
  @ApiOperation({ summary: 'Actualizar cantidad de un ítem del carrito | Update cart item quantity' })
  @ApiResponse({ status: 200, description: 'Cantidad actualizada | Quantity updated' })
  @ApiResponse({ status: 400, description: 'Stock insuficiente | Insufficient stock' })
  @ApiResponse({ status: 404, description: 'Ítem no encontrado | Item not found' })
  updateCartItem(
    @CurrentUser() user: User,
    @Param('itemId') itemId: string,
    @Body() updateCartItemDto: UpdateCartItemDto,
  ) {
    return this.cartService.updateCartItem(user, itemId, updateCartItemDto);
  }

  @Delete('items/:itemId')
  @ApiOperation({ summary: 'Eliminar un ítem del carrito | Remove an item from the cart' })
  @ApiResponse({ status: 200, description: 'Producto eliminado del carrito | Product removed from cart' })
  @ApiResponse({ status: 404, description: 'Ítem no encontrado | Item not found' })
  removeCartItem(@CurrentUser() user: User, @Param('itemId') itemId: string) {
    return this.cartService.removeCartItem(user, itemId);
  }

  @Delete()
  @ApiOperation({ summary: 'Vaciar el carrito completo | Clear the entire cart' })
  @ApiResponse({ status: 200, description: 'Carrito vaciado exitosamente | Cart cleared successfully' })
  clearCart(@CurrentUser() user: User) {
    return this.cartService.clearCart(user);
  }
}
