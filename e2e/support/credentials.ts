// Fake credentials for the throwaway e2e server only. They protect nothing.
export const E2E_USERNAME = 'e2e';
export const E2E_PASSWORD = 'e2e-fake-password-0000'; // gitleaks:allow
export const E2E_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'; // gitleaks:allow
export const E2E_PORT = 3100;
export const E2E_MASTER_KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8='; // gitleaks:allow
// The second e2e server (first-time setup, no user yet).
export const E2E_SETUP_PORT = 3101;
export const E2E_SETUP_CODE = 'ABCD-2345-WXYZ'; // gitleaks:allow
// The e2e server reads this forwarded address as the visitor's Tailscale address.
export const E2E_TAILNET_IP = '100.64.0.7';
