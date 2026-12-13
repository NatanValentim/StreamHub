import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterOutlet } from '@angular/router';
import { AuthStore } from './core/auth/auth.store';

/**
 * Application shell: a single toolbar (brand + signed-in spectator) and the
 * routed content (FR-002/FR-003/FR-004).
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatToolbarModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly authStore = inject(AuthStore);

  /** Display name of the authenticated spectator, or null when signed out (FR-004). */
  readonly displayName = computed(() => this.authStore.session()?.displayName ?? null);
}
