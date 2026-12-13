import { TestBed } from '@angular/core/testing';
import { LiveBadgeComponent } from './live-badge.component';

describe('LiveBadgeComponent', () => {
  function create(visible: boolean) {
    TestBed.configureTestingModule({ imports: [LiveBadgeComponent] });
    const fixture = TestBed.createComponent(LiveBadgeComponent);
    fixture.componentRef.setInput('visible', visible);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the "AO VIVO" badge for live channels', () => {
    const fixture = create(true);
    const chip = fixture.nativeElement.querySelector('mat-chip') as HTMLElement | null;

    expect(chip).not.toBeNull();
    expect(chip?.textContent).toContain('AO VIVO');
    expect(chip?.getAttribute('aria-label')).toBe('Canal transmitindo ao vivo');
  });

  it('renders nothing for offline channels (@if)', () => {
    const fixture = create(false);

    expect(fixture.nativeElement.querySelector('mat-chip')).toBeNull();
  });
});
