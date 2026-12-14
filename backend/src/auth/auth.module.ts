import { Module } from '@nestjs/common';
import { AuthController } from './http/auth.controller';
import { LoginService } from './domain/login.service';
import { SignatureProvider } from '@/signature/signature.provider';
import { ChallengeProvider } from '@/challenge/challenge.provider';

@Module({
  controllers: [AuthController],
  providers: [LoginService, SignatureProvider, ChallengeProvider],
})
export class AuthModule {}
