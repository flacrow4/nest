import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  ArgumentsHost,
  NotFoundException,
  BadRequestException,
  HttpException,
} from '@nestjs/common';

import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;

  let mockResponse: {
    status: ReturnType<typeof jest.fn>;
    json: ReturnType<typeof jest.fn>;
  };

  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
      }),
    } as unknown as ArgumentsHost;
  });

  it('должен вернуть статус 404 и сообщение об ошибке', () => {
    const exception = new NotFoundException('Врач не найден');

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      error: 'Врач не найден',
    });
  });

  it('должен взять первое сообщение, если message — массив', () => {
    const exception = new BadRequestException(['первая', 'вторая']);

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      error: 'первая',
    });
  });

  it('должен вернуть строку, если getResponse() вернул строку', () => {
    const exception = new HttpException('Текст', 418);

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(418);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      error: 'Текст',
    });
  });

  it('должен подставить «Ошибка», если в ответе нет message', () => {
    const exception = new HttpException({}, 400);

    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      error: 'Ошибка',
    });
  });
});