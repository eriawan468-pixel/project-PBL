import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LacakComponent } from './lacak.component';

describe('LacakComponent', () => {
  let component: LacakComponent;
  let fixture: ComponentFixture<LacakComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LacakComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LacakComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
