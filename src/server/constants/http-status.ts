const HTTP_STATUS = {
  ok: 200,
  noContent: 204,
  seeOther: 303,
  notModified: 304,
  permanentRedirect: 308,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  contentTooLarge: 413,
  tooManyRequests: 429,
  internalServerError: 500,
  serviceUnavailable: 503,
} as const;

export { HTTP_STATUS };
