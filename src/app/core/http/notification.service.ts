import { Component, inject, Injectable } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { AppError } from '../errors/app-error';

/** Data accepted by the confirmation dialog. */
export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}

/**
 * Small Material dialog used for critical confirmations (ui-contracts.md).
 * Declared here because it is an implementation detail of the notification
 * layer and never opened directly by features.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p>{{ data.message }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="false">
        {{ data.cancelLabel }}
      </button>
      <button mat-flat-button type="button" [mat-dialog-close]="true">
        {{ data.confirmLabel }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}

/**
 * Centralized user feedback: snackbars for transient messages and a dialog for
 * critical confirmations (R4 / ui-contracts.md). Every message is pt-BR
 * (Constituição VII).
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  /** Displays a normalized `AppError`, styling it by severity. */
  notify(error: AppError): void {
    this.snackBar.open(error.message, 'Fechar', {
      duration: error.severity === 'error' ? 8000 : 6000,
      panelClass: ['sh-snack', `sh-snack-${error.severity}`],
    });
  }

  success(message: string): void {
    this.open(message, 'sh-snack-success');
  }

  info(message: string): void {
    this.open(message, 'sh-snack-info');
  }

  warning(message: string): void {
    this.open(message, 'sh-snack-warning');
  }

  error(message: string): void {
    this.open(message, 'sh-snack-error', 8000);
  }

  /**
   * Asks the user to confirm a destructive/irreversible action.
   * Resolves `false` when the dialog is dismissed without a choice.
   */
  async confirm(data: Partial<ConfirmDialogData> & { message: string }): Promise<boolean> {
    const reference = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        width: '420px',
        autoFocus: 'dialog',
        data: {
          title: 'Confirmação',
          confirmLabel: 'Confirmar',
          cancelLabel: 'Cancelar',
          ...data,
        },
      },
    );

    const result = await firstValueFrom(reference.afterClosed());
    return result === true;
  }

  private open(message: string, panelClass: string, duration = 5000): void {
    this.snackBar.open(message, 'Fechar', { duration, panelClass: ['sh-snack', panelClass] });
  }
}
