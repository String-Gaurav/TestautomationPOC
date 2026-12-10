import { type Page, type Locator } from '@playwright/test';

/**
 * Page object for /login.
 * All locators come from playbook/locators/LoginPage.json (addedBy STORY-002).
 */
export class LoginPage {
  /** Page H1 'Log in'; use to assert the shopper is still on the Login page. */
  readonly loginHeading: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  /** Error banner (role=alert). Appears only after a failed login submit. */
  readonly loginError: Locator;

  constructor(readonly page: Page) {
    this.loginHeading = page.getByRole('heading', { name: 'Log in', exact: true });
    this.emailInput = page.getByRole('textbox', { name: 'Email', exact: true });
    this.passwordInput = page.getByLabel('Password', { exact: true });
    this.loginButton = page.getByRole('button', { name: 'Log in', exact: true });
    this.loginError = page.getByTestId('login-error');
  }

  async goto() {
    await this.page.goto('/login');
  }

  /** Fills the form and submits. Does not assert the outcome — specs do that. */
  async login(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }
}
