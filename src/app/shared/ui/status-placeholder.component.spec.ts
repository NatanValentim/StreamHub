import { TestBed } from '@angular/core/testing';
import {
  StatusPlaceholderComponent,
  type StatusPlaceholderKind,
} from './status-placeholder.component';

describe('StatusPlaceholderComponent', () => {
  function create(kind: StatusPlaceholderKind) {
    TestBed.configureTestingModule({ imports: [StatusPlaceholderComponent] });
    const fixture = TestBed.createComponent(StatusPlaceholderComponent);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the offline state (FR-017/CE01)', () => {
    const fixture = create('offline');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Canal offline');
    expect(element.textContent).toContain('não está transmitindo');
  });

  it('shows the unavailable state with an aria-live region (FR-010/CE06)', () => {
    const fixture = create('unavailable');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Canais indisponíveis no momento');
    expect(element.querySelector('[aria-live="polite"]')).not.toBeNull();
  });
});
