export function paywallWebhookUrl(tokenId: string): string {
  return `${process.env.REACT_APP_PAYWALL_API_ENDPOINT}/paywall/webhook/${tokenId}`;
}
