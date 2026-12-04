import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { TotpService } from './totp.service';
import { FirebaseService } from '../common/firebase.service';
import { EncryptionService } from '../common/encryption.service';
import { PrismaModule } from '../common/prisma.module';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'bys-dev-secret-change-in-prod'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, FirebaseService, TotpService, EncryptionService],
  exports: [JwtModule, PassportModule, AuthService, FirebaseService, TotpService, EncryptionService],
})
export class AuthModule {}
