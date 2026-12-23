import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const handlers = [
  http.get('http://localhost:5000/api/v1/health', () => {
    return HttpResponse.json({
      success: true,
      data: {
        status: 'ok',
        service: 'storymapapp-backend',
      },
    });
  }),
];

export const server = setupServer(...handlers);
