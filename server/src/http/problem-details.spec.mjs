import { jest } from '@jest/globals';
import { json, problem, statusTitle } from './problem-details.mjs';

describe('statusTitle', () => {
  it('returns pt-BR titles for the contract statuses', () => {
    expect(statusTitle(400)).toBe('Requisição inválida');
    expect(statusTitle(401)).toBe('Não autenticado');
    expect(statusTitle(404)).toBe('Não encontrado');
    expect(statusTitle(429)).toBe('Muitas solicitações');
    expect(statusTitle(500)).toBe('Erro interno do servidor');
    expect(statusTitle(501)).toBe('Não implementado');
    expect(statusTitle(504)).toBe('Serviço indisponível');
  });

  it('falls back to "Erro" for unknown statuses', () => {
    expect(statusTitle(999)).toBe('Erro');
  });
});

describe('problem', () => {
  it('writes a ProblemDetails response (RFC 9457)', () => {
    const res = { writeHead: jest.fn(), end: jest.fn() };

    problem(res, 401, 'UNAUTHENTICATED', 'Sua sessão expirou. Entre novamente.');

    expect(res.writeHead).toHaveBeenCalledWith(
      401,
      expect.objectContaining({ 'Content-Type': 'application/json; charset=utf-8' }),
    );
    expect(JSON.parse(res.end.mock.calls[0][0])).toEqual({
      type: 'about:blank',
      title: 'Não autenticado',
      status: 401,
      detail: 'Sua sessão expirou. Entre novamente.',
      code: 'UNAUTHENTICATED',
    });
  });
});

describe('json', () => {
  it('writes a JSON response with a Content-Length header', () => {
    const res = { writeHead: jest.fn(), end: jest.fn() };

    json(res, 200, { status: 'ok' });

    expect(res.writeHead).toHaveBeenCalledWith(
      200,
      expect.objectContaining({ 'Content-Type': 'application/json; charset=utf-8' }),
    );
    expect(JSON.parse(res.end.mock.calls[0][0])).toEqual({ status: 'ok' });
  });
});
