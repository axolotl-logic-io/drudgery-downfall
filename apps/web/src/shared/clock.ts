function systemNow(): Date {
  return new Date();
}

function systemNowMs(): number {
  return Date.now();
}

export { systemNow, systemNowMs };
