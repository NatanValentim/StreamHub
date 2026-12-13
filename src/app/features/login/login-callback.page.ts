import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { callbackFromQueryParams } from '../../core/auth/oauth';

/**
 * OAuth callback landing page (FR-004/FR-005, contracts/auth-api.md).
 *
 * The ProductAPI redirects the browser here after the Twitch authorization.
 * On success the spectator is sent to the hub; on a denied/invalid callback the
 * pt-BR message is shown with a "Tentar novamente" action (US2/CE05).
 */
@Component({
  selector: 'app-login-callback-page',
  imports: [MatButtonModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="login-callback" aria-live="polite">
      <div class="login-callback-card">
        @if (error(); as failure) {
          <p class="login-callback-error" role="alert">{{ failure.message }}</p>
          <button mat-flat-button type="button" class="login-callback-retry" (click)="retry()">
            Tentar novamente
          </button>
        } @else {
          <mat-progress-spinner mode="indeterminate" diameter="36" />
          <p class="login-callback-status">Concluindo login…</p>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .login-callback {
        display: grid;
        place-items: center;
        min-height: calc(100vh - 64px);
        padding: 2rem 1.25rem;
        background: radial-gradient(circle at 50% 20%, rgba(108, 59, 244, 0.22), transparent 55%);
      }

      .login-callback-card {
        display: grid;
        justify-items: center;
        gap: 1rem;
        padding: 2rem 2.25rem;
        border: 1px solid var(--sh-border);
        border-radius: 18px;
        background: var(--sh-surface-raised);
        text-align: center;
      }

      .login-callback-status {
        margin: 0;
        color: #b8bce0;
        font-size: 0.9rem;
      }

      .login-callback-error {
        margin: 0;
        max-width: 40ch;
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
export class LoginCallbackPage implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /** pt-BR failure rendered when the callback cannot complete (US2/CE05). */
  readonly error = this.authStore.loginError;

  ngOnInit(): void {
    const callback = callbackFromQueryParams(this.route.snapshot.queryParamMap);
    void this.authStore.completeLogin(callback);
  }

  /** Restarts the flow from the public login page (FR-007). */
  retry(): void {
    void this.router.navigate(['/login']);
  }
}
