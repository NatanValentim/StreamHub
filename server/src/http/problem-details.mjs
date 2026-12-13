/**
 * HTTP response helpers shared by every handler (contracts/product-api.md).
 * User-facing text is always pt-BR (Constituição VII).
 */

/** Writes a JSON response with UTF-8 encoding and a Content-Length header. */
export function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

/** Writes a ProblemDetails (RFC 9457) response with pt-BR text (Constituição III). */
export function problem(res, status, code, detail) {
  return json(res, status, {
    type: 'about:blank',
    title: statusTitle(status),
    status,
    detail,
    code,
  });
}

/** Human-readable pt-BR title for an HTTP status (contracts/product-api.md → Códigos de erro). */
export function statusTitle(status) {
  switch (status) {
    case 400:
      return 'Requisição inválida';
    case 401:
      return 'Não autenticado';
    case 404:
      return 'Não encontrado';
    case 429:
      return 'Muitas solicitações';
    case 500:
      return 'Erro interno do servidor';
    case 501:
      return 'Não implementado';
    case 504:
      return 'Serviço indisponível';
    default:
      return 'Erro';
  }
}
