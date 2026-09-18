import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import authConfig from '../../config/auth.config';
import type { AccessTokenPayload } from '../auth.service';
import { liveSession, RefreshToken } from '../entities/refresh-token.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(authConfig.KEY)
    auth: ConfigType<typeof authConfig>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: auth.accessSecret,
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AccessTokenPayload> {
    if (!payload.sid) {
      throw new UnauthorizedException('Session unknown');
    }

    const alive = await this.refreshTokenRepo.existsBy({
      id: payload.sid,
      ...liveSession(),
    });
    if (!alive) {
      throw new UnauthorizedException('Session revoked');
    }

    return payload;
  }
}
