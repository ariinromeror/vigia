import type { ServerResponse } from 'node:http';

const ORDERS = [
  { id: 1001, customer: 'Ana', total: 24.5, status: 'paid' },
  { id: 1002, customer: 'Luis', total: 99.0, status: 'shipped' },
  { id: 1003, customer: 'Marta', total: 12.75, status: 'pending' },
];

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Handles the normal routes. Returns false when the path is not one of them. */
export function handleOrders(path: string, res: ServerResponse): boolean {
  if (path === '/health') sendJson(res, 200, { status: 'ok' });
  else if (path === '/orders') sendJson(res, 200, ORDERS);
  else return false;
  return true;
}
