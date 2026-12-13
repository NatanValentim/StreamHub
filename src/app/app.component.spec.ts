import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app.component';
import { AuthStore } from './core/auth/auth.store';
import type { Session } from './domain/models/session';

const session: Session = {
  userId: 'tw-12345',
  displayName: 'Namarava',
  avatarUrl: null,
  token: 'opaque-token',
  expiresAt: '2099-12-31T23:59:59Z',
};

describe('App', () => {
  const authSession = signal<Session | null>(null);

  beforeEach(async () => {
    authSession.set(null);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { session: authSession.asReadonly() } },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the router outlet', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
  });

  it('shows the "COMUNITY HUB" brand in the single toolbar (FR-002)', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('COMUNITY HUB');
  });

  it('hides "Conectado como" when there is no session (FR-004)', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).not.toContain('Conectado como');
  });

  it('shows "Conectado como {name}" when authenticated (FR-004)', () => {
    authSession.set(session);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Conectado como Namarava');
  });
});
