import { describe, it } from '@jest/globals';

describe('AuthController', () => {
  describe('login', () => {
    it('должен передать тело запроса в AuthService.login и вернуть его ответ', () => {
    });
  });

  describe('logout', () => {
    it('должен передать в сервис токен без префикса Bearer', () => {
    });

    it('должен выбросить 401, если заголовок не передан', () => {
    });

    it('должен принять bearer в нижнем регистре', () => {
    });
  });

  describe('getMe', () => {
    it('должен запросить менеджера по id из request.user', () => {
    });
  });
});
