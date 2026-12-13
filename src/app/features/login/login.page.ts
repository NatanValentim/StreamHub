import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from '../../core/auth/auth.store';

/**
 * Public login screen (FR-001 / ui-contracts.md → LoginPage).
 *
 * Sci-fi themed call to action that starts the ProductAPI OAuth flow; a
 * cancelled authorization keeps the spectator here with a pt-BR warning
 * (US1 scenario 2).
 */
@Component({
  selector: 'app-login-page',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="login-page" aria-labelledby="login-title">
      <div class="login-card">
        <p class="login-eyebrow">Multistream interativo</p>
        <h1 id="login-title" class="login-title">
          Hub de <span class="login-title-accent">Streams</span>
        </h1>
        <p class="login-subtitle">
          Entre com a Twitch para ver sua stream principal, seus canais seguidos e o chat em um só
          lugar.
        </p>

        <button
          mat-flat-button
          type="button"
          class="login-action"
          [disabled]="isLoggingIn()"
          (click)="startLogin()"
        >
          {{ isLoggingIn() ? 'Entrando…' : 'Entrar com Twitch' }}
        </button>

        @if (loginError(); as error) {
          <p class="login-error" role="alert">{{ error.message }}</p>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .login-page {
        display: grid;
        place-items: center;
        min-height: calc(100vh - 64px);
        padding: 2rem 1.25rem;
        background:
          radial-gradient(circle at 20% 15%, rgba(108, 59, 244, 0.28), transparent 45%),
          radial-gradient(circle at 85% 80%, rgba(23, 195, 178, 0.18), transparent 40%);
      }

      .login-card {
        position: relative;
        display: grid;
        justify-items: center;
        gap: 0.9rem;
        width: min(440px, 100%);
        padding: 2.75rem 2rem;
        text-align: center;
        border: 1px solid var(--sh-border);
        border-radius: 20px;
        background: var(--sh-surface-raised);
        box-shadow:
          0 0 0 1px rgba(47, 111, 235, 0.12),
          0 24px 70px rgba(6, 8, 20, 0.65);
        overflow: hidden;
      }

      .login-card::before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: 2px;
        background: linear-gradient(90deg, var(--sh-primary), var(--sh-tertiary));
        opacity: 0.9;
      }

      .login-eyebrow {
        margin: 0;
        font-size: 0.7rem;
        letter-spacing: 0.32em;
        text-transform: uppercase;
        color: var(--sh-tertiary);
      }

      .login-title {
        margin: 0;
        font-size: clamp(2rem, 6vw, 2.85rem);
        font-weight: 800;
        letter-spacing: 0.04em;
        color: #f1f2fb;
      }

      .login-title-accent {
        color: var(--sh-primary);
        text-shadow: 0 0 22px rgba(108, 59, 244, 0.6);
      }

      .login-subtitle {
        margin: 0;
        max-width: 34ch;
        color: #b8bce0;
        font-size: 0.92rem;
        line-height: 1.55;
      }

      .login-action {
        margin-top: 0.6rem;
        min-width: 15rem;
        letter-spacing: 0.04em;
      }

      .login-error {
        margin: 0.15rem 0 0;
        padding: 0.6rem 0.9rem;
        border: 1px solid rgba(255, 176, 32, 0.45);
        border-radius: 10px;
        background: rgba(255, 176, 32, 0.1);
        color: #ffd27a;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class LoginPage {
  private readonly authStore = inject(AuthStore);

  /** Last login failure; rendered inline so the spectator can retry (US1 c2). */
  readonly loginError = this.authStore.loginError;

  /** Disables the action while the ProductAPI round-trip runs. */
  readonly isLoggingIn = this.authStore.isLoggingIn;

  /** US1 — starts the ProductAPI OAuth redirect (FR-001/FR-003). */
  startLogin(): void {
    this.authStore.login();
  }
}
