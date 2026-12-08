
import { Injectable } from '@nestjs/common';
import { JwtStrategy } from '../strategies/jwt.strategy.js';

@Injectable()
export class JwtAuthGuard extends JwtStrategy {}
