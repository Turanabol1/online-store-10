import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC_KEY } from '../auth.constants.js';

// Маркерний декоратор: маршрут доступний без Access Token
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
