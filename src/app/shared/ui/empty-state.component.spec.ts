import { TestBed } from '@angular/core/testing';
import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  function create() {
    TestBed.configureTestingModule({ imports: [EmptyStateComponent] });
    return TestBed.createComponent(EmptyStateComponent);
  }

  it('renders the title and message', () => {
    const fixture = create();
    fixture.componentRef.setInput('title', 'Nenhum canal seguido');
    fixture.componentRef.setInput('message', 'Siga canais na Twitch para começar');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Nenhum canal seguido');
    expect(text).toContain('Siga canais na Twitch para começar');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders the optional action and emits it on click', () => {
    const fixture = create();
    const action = jest.fn();
    fixture.componentInstance.action.subscribe(action);
    fixture.componentRef.setInput('title', 'Canais indisponíveis');
    fixture.componentRef.setInput('actionLabel', 'Tentar novamente');
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.textContent).toContain('Tentar novamente');

    button.click();

    expect(action).toHaveBeenCalledTimes(1);
  });
});
