import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  UseGuards,
  Patch,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto } from './dtos/register.dto';
import { LoginDto } from './dtos/login.dto';
import { ForgotPasswordDto } from './dtos/forgot-password.dto';
import { ResetPasswordDto } from './dtos/reset-password.dto';
import { UpdateLocationDto } from './dtos/update-location.dto';
import { UpdateProfileDto } from '../users/dtos/update-profile.dto';
import { GoogleLoginDto } from './dtos/google-login.dto';
import { UpdatePushTokenDto } from './dtos/update-push-token.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // -------------------------
  // REGISTRO
  // -------------------------
  @Post('register')
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @ApiOperation({
    summary: 'Registrar nuevo usuario | Register new user',
    description: 'Crea una nueva cuenta de usuario con email y contraseña. Retorna un token JWT para autenticación inmediata. El email debe ser único en el sistema.\n\nCreates a new user account with email and password. Returns a JWT token for immediate authentication. The email must be unique in the system.'
  })
  @ApiResponse({
    status: 201,
    description: 'Usuario registrado exitosamente. Retorna el usuario creado y un token de acceso JWT. | User registered successfully. Returns the created user and a JWT access token.',
  })
  @ApiResponse({
    status: 409,
    description: 'El email ya está registrado en el sistema. Use otro email o recupere su contraseña. | The email is already registered in the system. Use a different email or recover your password.',
  })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  // -------------------------
  // LOGIN
  // -------------------------
  @Post('login')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Iniciar sesión | Log in',
    description: 'Autentica al usuario con email y contraseña. Retorna un token JWT para usar en peticiones protegidas.\n\nAuthenticates the user with email and password. Returns a JWT token to use in protected requests.'
  })
  @ApiResponse({
    status: 200,
    description: 'Login exitoso. Retorna el usuario y un token de acceso JWT válido. | Login successful. Returns the user and a valid JWT access token.',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales inválidas. Email o contraseña incorrectos. | Invalid credentials. Incorrect email or password.',
  })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }


  // -------------------------
  // GOOGLE LOGIN
  // -------------------------
  @Post('google')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Iniciar sesión con Google | Log in with Google',
    description: 'Autentica al usuario usando Google Sign-In. Acepta el ID token de Google y retorna un JWT de la aplicación.\n\nAuthenticates the user using Google Sign-In. Accepts the Google ID token and returns an application JWT.'
  })
  @ApiResponse({
    status: 200,
    description: 'Login con Google exitoso. | Google login successful.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token de Google inválido. | Invalid Google token.',
  })
  async loginWithGoogle(@Body() googleLoginDto: GoogleLoginDto) {
    return this.authService.loginWithGoogle(googleLoginDto);
  }

  // -------------------------
  // FORGOT PASSWORD
  // -------------------------
  @Post('forgot-password')
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Solicitar recuperación de contraseña | Request password recovery',
    description: 'Envía un email con un token para restablecer la contraseña. Por seguridad, siempre retorna 200 aunque el email no exista en el sistema.\n\nSends an email with a token to reset the password. For security, it always returns 200 even if the email does not exist in the system.'
  })
  @ApiResponse({
    status: 200,
    description: 'Solicitud procesada. Si el email existe, se enviará un correo con instrucciones. | Request processed. If the email exists, an email with instructions will be sent.',
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  // -------------------------
  // RESET PASSWORD
  // -------------------------
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Restablecer contraseña | Reset password',
    description: 'Permite establecer una nueva contraseña usando el token recibido por email. El token tiene una validez limitada (generalmente 1 hora).\n\nAllows setting a new password using the token received by email. The token has a limited validity (usually 1 hour).'
  })
  @ApiResponse({
    status: 200,
    description: 'Contraseña actualizada exitosamente. Puede iniciar sesión con la nueva contraseña. | Password updated successfully. You can log in with the new password.',
  })
  @ApiResponse({
    status: 404,
    description: 'Token inválido o expirado. Solicite un nuevo token de recuperación. | Invalid or expired token. Request a new recovery token.',
  })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  // -------------------------
  // ME (perfil actual)
  // -------------------------
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener usuario autenticado | Get authenticated user',
    description: 'Retorna los datos básicos del usuario actualmente autenticado según el token JWT. Para obtener el perfil completo con mascotas, use GET /users/profile.\n\nReturns the basic data of the currently authenticated user based on the JWT token. To get the full profile with pets, use GET /users/profile.'
  })
  @ApiResponse({
    status: 200,
    description: 'Datos básicos del usuario autenticado. | Basic data of the authenticated user.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token de autenticación inválido o expirado. | Invalid or expired authentication token.',
  })
  async getProfile(@CurrentUser() user: User) {
    return { user };
  }

  // -------------------------
  // UPDATE LOCATION
  // -------------------------
  @Patch('location')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar ubicación del usuario | Update user location',
    description: 'Actualiza la dirección y coordenadas geográficas del usuario. Útil para búsquedas de tiendas cercanas basadas en la ubicación del usuario.\n\nUpdates the address and geographic coordinates of the user. Useful for nearby shop searches based on the user location.'
  })
  @ApiResponse({
    status: 200,
    description: 'Ubicación actualizada exitosamente. Incluye dirección, ciudad, provincia, latitud y longitud. | Location updated successfully. Includes address, city, province, latitude and longitude.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token de autenticación inválido o expirado. | Invalid or expired authentication token.',
  })
  async updateLocation(
    @CurrentUser() user: User,
    @Body() updateLocationDto: UpdateLocationDto,
  ) {
    return this.authService.updateLocation(user.id, updateLocationDto);
  }

  // -------------------------
  // UPDATE PROFILE
  // -------------------------
  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar perfil del usuario | Update user profile',
    description: 'Actualiza el nombre y teléfono del usuario. El email no puede ser modificado por seguridad.\n\nUpdates the user name and phone number. The email cannot be modified for security reasons.'
  })
  @ApiResponse({
    status: 200,
    description: 'Perfil actualizado exitosamente. Incluye nombre y teléfono. | Profile updated successfully. Includes name and phone number.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token de autenticación inválido o expirado. | Invalid or expired authentication token.',
  })
  async updateProfile(
    @CurrentUser() user: User,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, updateProfileDto);
  }

  // -------------------------
  // UPDATE PUSH TOKEN
  // -------------------------
  @Patch('push-token')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Registrar push token del dispositivo | Register device push token',
    description: 'Guarda el Expo Push Token del dispositivo para recibir notificaciones push.\n\nSaves the device Expo Push Token to receive push notifications.',
  })
  @ApiResponse({
    status: 200,
    description: 'Push token registrado exitosamente. | Push token registered successfully.',
  })
  async updatePushToken(
    @CurrentUser() user: User,
    @Body() dto: UpdatePushTokenDto,
  ) {
    return this.authService.updatePushToken(user.id, dto.pushToken);
  }
}
