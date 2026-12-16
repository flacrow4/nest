import { describe, it } from '@jest/globals';


// Задача 6. AuthService подменяется моком с validateAccessToken.
// Нужен фейковый ExecutionContext: switchToHttp().getRequest(), getHandler(), getClass().

describe('JwtAuthGuard', () => {
  it('должен выбросить 401, если нет заголовка Authorization', () => {
    // headers: {} → UnauthorizedException «Необходима авторизация», validateAccessToken не вызывался.
  });

  it('должен выбросить 401, если схема не Bearer', () => {
    // 'Basic xxx' и 'Token xxx' → «Необходима авторизация».
  });

  it('должен выбросить 401, если после Bearer нет токена', () => {
    // 'Bearer ' и 'Bearer    ' → «Токен не передан».
  });

  it('должен принять Bearer в любом регистре', () => {
    // 'bearer xxx' и 'BEARER xxx' → validateAccessToken вызван с 'xxx'.
  });

  it('должен передать в сервис токен без префикса и пробелов', () => {
    // 'Bearer   xxx  ' → validateAccessToken('xxx').
  });

  it('должен пробросить 401, если сервис отклонил токен', () => {
    // validateAccessToken бросает UnauthorizedException → guard бросает её же, request.user не заполнен.
  });

  it('должен заполнить request.user и вернуть true для валидного токена', () => {
    // validateAccessToken возвращает { sub: 1, email: 'anna@example.com', ... }
    // → request.user = { id: 1, email: 'anna@example.com' }, canActivate → true.
    // После задачи 5 в request.user также jti и exp.
  });

  it('должен пропустить без токена роут с @Public()', () => {
    // После задачи 5. Reflector возвращает isPublic = true → true без заголовка,
    // validateAccessToken не вызывался. Проверить метку и на методе, и на классе.
  });
});
