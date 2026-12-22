import { describe, it } from '@jest/globals';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';

// Сейчас HttpExceptionFilter лежит в src/main.ts, а импорт main.ts запускает bootstrap()
// и поднимает приложение. Поэтому эти тесты пишутся после задачи 10: фильтр переезжает
// в src/common/filters/http-exception.filter.ts.
// Нужен фейковый ArgumentsHost: switchToHttp().getResponse() с моками status() и json().

describe('HttpExceptionFilter', () => {
  it('должен вернуть статус исключения и тело { success: false, error }', () => {
    // new NotFoundException('Врач не найден') → status(404), json({ success: false, error: 'Врач не найден' }).
  });

  it('должен взять первое сообщение, если message — массив', () => {
    // new BadRequestException(['первая', 'вторая']) → error: 'первая'.
  });

  it('должен вернуть строку, если getResponse() вернул строку', () => {
    // new HttpException('Текст', 418) → status(418), error: 'Текст'.
  });

  it('должен подставить «Ошибка», если в ответе нет message', () => {
    // new HttpException({}, 400) → error: 'Ошибка'.
  });
});
