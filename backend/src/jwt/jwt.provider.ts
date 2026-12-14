import { JWT_SERVICE } from '@/jwt/domain';
import { HmacJwtService } from './infrastructure/hmac-jwt.service';

export const JwtProvider = {
  provide: JWT_SERVICE,
  useFactory: () => new HmacJwtService(),
};
